import { z } from 'zod';
import type { Bind, Database } from '../../platform/database/index.ts';
import {
    aiFeedbackRatingSchema,
    type AiFeedbackRecordInput,
    type AiUsageRecordInput,
} from './ai-usage.schema.ts';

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

const feedbackCountRowSchema = z.object({
    thumbs_up: z.coerce.number().int(),
    thumbs_down: z.coerce.number().int(),
});

const feedbackItemRowSchema = z.object({
    id: z.string(),
    session_id: z.string(),
    message_key: z.string(),
    rating: aiFeedbackRatingSchema,
    tenant_id: z.string().nullable(),
    environment_id: z.string().nullable(),
    user_id: z.string().nullable(),
    user_name: z.string().nullable(),
    model: z.string(),
    prompt_text: z.string().nullable(),
    assistant_text: z.string().nullable(),
    screen_path: z.string().nullable(),
    updated_at: z.coerce.string(),
});

export type AiFeedbackItemRow = z.output<typeof feedbackItemRowSchema>;

/** Menyimpan atau memperbarui penilaian 👍/👎 pengguna per pesan asisten CoMetta. */
export async function recordAiFeedback(
    db: Database,
    input: AiFeedbackRecordInput,
): Promise<{ id: string }> {
    const id = Bun.randomUUIDv7();
    const saved = await db.one(
        z.object({ id: z.string() }),
        `insert into ai_feedback_events (
            id,
            session_id,
            message_key,
            rating,
            tenant_id,
            environment_id,
            user_id,
            user_name,
            model,
            prompt_text,
            assistant_text,
            screen_path,
            updated_at
        ) values (
            $1::uuid, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now()
        )
        on conflict (session_id, message_key) do update set
            rating = excluded.rating,
            user_name = coalesce(excluded.user_name, ai_feedback_events.user_name),
            prompt_text = coalesce(excluded.prompt_text, ai_feedback_events.prompt_text),
            assistant_text = coalesce(excluded.assistant_text, ai_feedback_events.assistant_text),
            screen_path = coalesce(excluded.screen_path, ai_feedback_events.screen_path),
            updated_at = now()
        returning id`,
        [
            id,
            input.session_id,
            input.message_key,
            input.rating,
            input.tenant_id ?? null,
            input.environment_id ?? null,
            input.user_id ?? null,
            input.user_name ?? null,
            input.model,
            input.prompt_text ?? null,
            input.assistant_text ?? null,
            input.screen_path ?? null,
        ],
    );
    return { id: saved?.id ?? id };
}

export async function summarizeAiFeedback(
    db: Database,
    filter: {
        tenantId?: string;
        rating?: 'up' | 'down';
        limit?: number;
    },
): Promise<{
    thumbs_up: number;
    thumbs_down: number;
    total_feedback: number;
    satisfaction_pct: number | null;
    items: AiFeedbackItemRow[];
}> {
    const countConditions: string[] = [];
    const countParams: Bind[] = [];
    if (filter.tenantId) {
        countParams.push(filter.tenantId);
        countConditions.push(`tenant_id = $${countParams.length}`);
    }
    const countWhere = countConditions.length
        ? `where ${countConditions.join(' and ')}`
        : '';
    const counts = await db.one(
        feedbackCountRowSchema,
        `select
            count(*) filter (where rating = 'up')::integer as thumbs_up,
            count(*) filter (where rating = 'down')::integer as thumbs_down
         from ai_feedback_events
         ${countWhere}`,
        countParams,
    );
    const thumbsUp = counts?.thumbs_up ?? 0;
    const thumbsDown = counts?.thumbs_down ?? 0;
    const total = thumbsUp + thumbsDown;

    const listConditions = [...countConditions];
    const listParams = [...countParams];
    if (filter.rating) {
        listParams.push(filter.rating);
        listConditions.push(`rating = $${listParams.length}`);
    }
    listParams.push(filter.limit ?? 50);
    const listWhere = listConditions.length
        ? `where ${listConditions.join(' and ')}`
        : '';
    const items = await db.rows(
        feedbackItemRowSchema,
        `select
            id::text as id,
            session_id,
            message_key,
            rating,
            tenant_id,
            environment_id,
            user_id,
            user_name,
            model,
            prompt_text,
            assistant_text,
            screen_path,
            updated_at::text as updated_at
         from ai_feedback_events
         ${listWhere}
         order by updated_at desc
         limit $${listParams.length}::integer`,
        listParams,
    );

    return {
        thumbs_up: thumbsUp,
        thumbs_down: thumbsDown,
        total_feedback: total,
        satisfaction_pct:
            total > 0 ? Math.round((thumbsUp / total) * 1000) / 10 : null,
        items,
    };
}
