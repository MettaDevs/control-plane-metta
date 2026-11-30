import { z } from 'zod';
import type { Bind, Database } from '../../platform/database/index.ts';
import type { AiUsageRecordInput } from './ai-usage.schema.ts';

const usageSummaryRowSchema = z.object({
    tenant_id: z.string().nullable(),
    environment_id: z.string().nullable(),
    model: z.string(),
    provider: z.string().nullable(),
    is_byok: z.boolean(),
    turns: z.coerce.number().int(),
    prompt_tokens: z.coerce.number().int(),
    completion_tokens: z.coerce.number().int(),
    cached_tokens: z.coerce.number().int(),
    total_tokens: z.coerce.number().int(),
    raw_cost_usd: z.coerce.number(),
});

export type AiUsageSummaryRow = z.output<typeof usageSummaryRowSchema>;

export async function recordAiUsage(
    db: Database,
    input: AiUsageRecordInput,
): Promise<{ id: string }> {
    const id = Bun.randomUUIDv7();
    await db.execute(
        `insert into ai_usage_events (
            id,
            session_id,
            tenant_id,
            environment_id,
            legal_entity_id,
            user_id,
            model,
            provider,
            is_byok,
            steps,
            duration_ms,
            prompt_tokens,
            completion_tokens,
            cached_tokens,
            total_tokens,
            raw_cost_usd
        ) values (
            $1::uuid, $2, $3, $4, $5, $6, $7, $8, $9::boolean,
            $10::integer, $11::integer, $12::bigint, $13::bigint,
            $14::bigint, $15::bigint, $16::numeric
        )`,
        [
            id,
            input.session_id,
            input.tenant_id ?? null,
            input.environment_id ?? null,
            input.legal_entity_id ?? null,
            input.user_id ?? null,
            input.model,
            input.provider ?? null,
            input.is_byok,
            input.steps,
            input.duration_ms,
            input.usage.prompt_tokens,
            input.usage.completion_tokens,
            input.usage.cached_tokens,
            input.usage.total_tokens,
            input.usage.raw_cost_usd ?? null,
        ],
    );
    return { id };
}

export async function summarizeAiUsage(
    db: Database,
    filter: { tenantId?: string; environmentId?: string },
): Promise<{
    total_turns: number;
    total_tokens: number;
    total_raw_cost_usd: number;
    breakdown: AiUsageSummaryRow[];
}> {
    const conditions: string[] = [];
    const params: Bind[] = [];
    if (filter.tenantId) {
        params.push(filter.tenantId);
        conditions.push(`tenant_id = $${params.length}`);
    }
    if (filter.environmentId) {
        params.push(filter.environmentId);
        conditions.push(`environment_id = $${params.length}`);
    }
    const where = conditions.length ? `where ${conditions.join(' and ')}` : '';
    const breakdown = await db.rows(
        usageSummaryRowSchema,
        `select
            tenant_id,
            environment_id,
            model,
            provider,
            is_byok,
            count(*)::integer as turns,
            coalesce(sum(prompt_tokens), 0)::bigint as prompt_tokens,
            coalesce(sum(completion_tokens), 0)::bigint as completion_tokens,
            coalesce(sum(cached_tokens), 0)::bigint as cached_tokens,
            coalesce(sum(total_tokens), 0)::bigint as total_tokens,
            coalesce(sum(raw_cost_usd), 0)::double precision as raw_cost_usd
         from ai_usage_events
         ${where}
         group by tenant_id, environment_id, model, provider, is_byok
         order by raw_cost_usd desc, total_tokens desc`,
        params,
    );

    return {
        total_turns: breakdown.reduce((sum, r) => sum + r.turns, 0),
        total_tokens: breakdown.reduce((sum, r) => sum + r.total_tokens, 0),
        total_raw_cost_usd: breakdown.reduce(
            (sum, r) => sum + r.raw_cost_usd,
            0,
        ),
        breakdown,
    };
}
