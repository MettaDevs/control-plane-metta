import { describe, expect, test } from 'bun:test';
import {
    aiFeedbackRecordSchema,
    aiUsageRecordSchema,
    signAiUsagePayload,
    verifyAiUsageSignature,
} from '../../../src/environments/ai-usage/ai-usage.schema.ts';

describe('ai-usage webhook contract', () => {
    const secret = 'test-signing-secret-at-least-16-bytes';
    const samplePayload = {
        session_id: 'aeafe1ad-136d-4d9a-8e73-9d5b0290667c',
        tenant_id: 'klinik-contoh',
        environment_id: 'demo',
        legal_entity_id: null,
        user_id: 'user-01',
        model: 'tencent/hy4-flash',
        provider: 'Tencent',
        is_byok: false,
        steps: 1,
        duration_ms: 4422,
        usage: {
            prompt_tokens: 171,
            completion_tokens: 419,
            cached_tokens: 0,
            total_tokens: 590,
            raw_cost_usd: 0.0000648545,
        },
    };

    test('verifies valid HMAC-SHA256 signature and rejects tampered body or missing secret', () => {
        const body = new TextEncoder().encode(JSON.stringify(samplePayload));
        const sig = signAiUsagePayload(secret, body);

        expect(sig.startsWith('sha256=')).toBe(true);
        expect(verifyAiUsageSignature(secret, body, sig)).toBe(true);
        expect(verifyAiUsageSignature(undefined, body, sig)).toBe(false);
        expect(verifyAiUsageSignature(secret, body, null)).toBe(false);
        expect(
            verifyAiUsageSignature(
                secret,
                new TextEncoder().encode(
                    JSON.stringify({ ...samplePayload, steps: 2 }),
                ),
                sig,
            ),
        ).toBe(false);
    });

    test('parses UsageRecord from ai-runtime-metta', () => {
        const parsed = aiUsageRecordSchema.safeParse(samplePayload);
        expect(parsed.success).toBe(true);
        if (parsed.success) {
            expect(parsed.data.tenant_id).toBe('klinik-contoh');
            expect(parsed.data.environment_id).toBe('demo');
            expect(parsed.data.usage.raw_cost_usd).toBe(0.0000648545);
        }
    });

    test('parses CoMetta feedback payload', () => {
        const parsed = aiFeedbackRecordSchema.safeParse({
            session_id: 'aeafe1ad-136d-4d9a-8e73-9d5b0290667c',
            message_key: 'a:0',
            rating: 'down',
            tenant_id: 'klinik-contoh',
            environment_id: 'production',
            user_id: 'user-01',
            user_name: 'Sinta',
            model: 'tencent/hy4-flash',
            prompt_text: 'Ringkas omzet hari ini',
            assistant_text: 'Maaf data belum tersedia',
            screen_path: '/billing/payments',
        });
        expect(parsed.success).toBe(true);
        if (parsed.success) {
            expect(parsed.data.rating).toBe('down');
            expect(parsed.data.message_key).toBe('a:0');
        }
    });
});
