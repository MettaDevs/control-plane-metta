import { afterAll, describe, expect, test } from 'bun:test';
import { agentRouter } from '../../../src/agent.ts';
import { signAiUsagePayload } from '../../../src/environments/ai-usage/ai-usage.schema.ts';
import { createApplication } from '../../../src/platform/http/index.ts';
import { createOperator } from '../../../src/platform/operator-identity/index.ts';
import { Database } from '../../../src/platform/database/index.ts';
import { consoleTestApp } from '../../support/console-app.ts';

describe.skipIf(!process.env.DB_HOST)('ai-usage routes', () => {
    if (!process.env.DB_HOST) return;
    const { config, pool, call, sessionOf, close } = consoleTestApp(24);
    const webhookSecret = 'ai-usage-webhook-secret-16';
    const agent = createApplication(
        { ...config, AI_USAGE_WEBHOOK_SECRET: webhookSecret },
        agentRouter({ ...config, AI_USAGE_WEBHOOK_SECRET: webhookSecret }),
    );
    const db = new Database(pool);
    const email = `ai-usage-${crypto.randomUUID()}@example.com`;
    const password = 'correct horse battery staple';

    afterAll(async () => {
        await db.release();
        await agent.close();
        await close();
    });

    test('verifies webhook signature and summarizes usage in console API', async () => {
        expect((await call('/api/v1/ai-usage')).status).toBe(401);

        const payload = {
            session_id: crypto.randomUUID(),
            tenant_id: `tenant-${crypto.randomUUID()}`,
            environment_id: 'production',
            legal_entity_id: null,
            user_id: 'user-1',
            model: 'tencent/hy4-flash',
            provider: 'Tencent',
            is_byok: false,
            steps: 2,
            duration_ms: 950,
            usage: {
                prompt_tokens: 120,
                completion_tokens: 80,
                cached_tokens: 20,
                total_tokens: 200,
                raw_cost_usd: 0.000125,
            },
        };
        const raw = new TextEncoder().encode(JSON.stringify(payload));
        const badSig = await agent.handle(
            new Request('http://localhost/api/internal/v1/ai-usage', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-webhook-signature': 'sha256=deadbeef',
                },
                body: raw,
            }),
            '127.0.0.1',
        );
        expect(badSig.status).toBe(401);

        const okWebhook = await agent.handle(
            new Request('http://localhost/api/internal/v1/ai-usage', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-webhook-signature': signAiUsagePayload(
                        webhookSecret,
                        raw,
                    ),
                },
                body: raw,
            }),
            '127.0.0.1',
        );
        expect(okWebhook.status).toBe(201);
        const created = (await okWebhook.json()) as { id: string };
        expect(created.id).toBeTruthy();

        await createOperator(
            db,
            { name: 'Operator AI Usage', email, password },
            { operatorId: null, ipAddress: null },
        );
        const cookie = sessionOf(
            await call('/login', { method: 'POST', body: { email, password } }),
        );
        const summaryRes = await call(
            `/api/v1/ai-usage?tenant_id=${encodeURIComponent(payload.tenant_id)}`,
            { cookie },
        );
        expect(summaryRes.status).toBe(200);
        const summary = (await summaryRes.json()) as {
            total_turns: number;
            total_tokens: number;
            total_raw_cost_usd: number;
            breakdown: { model: string; turns: number }[];
        };
        expect(summary.total_turns).toBe(1);
        expect(summary.total_tokens).toBe(200);
        expect(summary.total_raw_cost_usd).toBeCloseTo(0.000125, 8);
        expect(summary.breakdown[0]).toMatchObject({
            model: 'tencent/hy4-flash',
            turns: 1,
        });

        const fbPayload = {
            session_id: payload.session_id,
            message_key: 'a:0',
            rating: 'up' as const,
            tenant_id: payload.tenant_id,
            environment_id: 'production',
            user_id: 'user-1',
            user_name: 'Sinta',
            model: 'tencent/hy4-flash',
            prompt_text: 'Berapa omzet hari ini?',
            assistant_text: 'Total Rp 500.000.',
            screen_path: '/billing/payments',
        };
        const fbRaw = new TextEncoder().encode(JSON.stringify(fbPayload));
        const fbRes1 = await agent.handle(
            new Request('http://localhost/api/internal/v1/ai-feedback', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-webhook-signature': signAiUsagePayload(
                        webhookSecret,
                        fbRaw,
                    ),
                },
                body: fbRaw,
            }),
            '127.0.0.1',
        );
        expect(fbRes1.status).toBe(201);

        // Toggle vote up -> down updates existing row via unique (session_id, message_key).
        const fbRaw2 = new TextEncoder().encode(
            JSON.stringify({ ...fbPayload, rating: 'down' }),
        );
        const fbRes2 = await agent.handle(
            new Request('http://localhost/api/internal/v1/ai-feedback', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-webhook-signature': signAiUsagePayload(
                        webhookSecret,
                        fbRaw2,
                    ),
                },
                body: fbRaw2,
            }),
            '127.0.0.1',
        );
        expect(fbRes2.status).toBe(201);

        const fbSummaryRes = await call(
            `/api/v1/ai-feedback?tenant_id=${encodeURIComponent(payload.tenant_id)}`,
            { cookie },
        );
        expect(fbSummaryRes.status).toBe(200);
        const fbSummary = (await fbSummaryRes.json()) as {
            thumbs_up: number;
            thumbs_down: number;
            total_feedback: number;
            satisfaction_pct: number | null;
            items: { rating: string; user_name: string | null }[];
        };
        expect(fbSummary.total_feedback).toBe(1);
        expect(fbSummary.thumbs_up).toBe(0);
        expect(fbSummary.thumbs_down).toBe(1);
        expect(fbSummary.satisfaction_pct).toBe(0);
        expect(fbSummary.items[0]).toMatchObject({
            rating: 'down',
            user_name: 'Sinta',
        });
    });
});
