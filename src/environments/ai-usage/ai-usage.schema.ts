import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const aiUsageMetricsSchema = z.object({
    prompt_tokens: z.number().int().min(0),
    completion_tokens: z.number().int().min(0),
    cached_tokens: z.number().int().min(0).default(0),
    total_tokens: z.number().int().min(0),
    raw_cost_usd: z.number().min(0).nullable().optional(),
});

export const aiUsageRecordSchema = z.object({
    session_id: z.string().min(1).max(120),
    tenant_id: z.string().min(1).max(120).nullable().optional(),
    environment_id: z.string().min(1).max(120).nullable().optional(),
    legal_entity_id: z.string().min(1).max(120).nullable().optional(),
    user_id: z.string().min(1).max(120).nullable().optional(),
    model: z.string().min(1).max(160),
    provider: z.string().min(1).max(120).nullable().optional(),
    is_byok: z.boolean().default(false),
    steps: z.number().int().min(1).default(1),
    duration_ms: z.number().int().min(0).default(0),
    usage: aiUsageMetricsSchema,
});

export type AiUsageRecordInput = z.output<typeof aiUsageRecordSchema>;

export const aiUsageQuerySchema = z.object({
    tenant_id: z.string().min(1).max(120).optional(),
    environment_id: z.string().min(1).max(120).optional(),
});

export const aiFeedbackRatingSchema = z.enum(['up', 'down']);

export const aiFeedbackRecordSchema = z.object({
    session_id: z.string().min(1).max(120),
    message_key: z.string().min(1).max(60),
    rating: aiFeedbackRatingSchema,
    tenant_id: z.string().min(1).max(120).nullable().optional(),
    environment_id: z.string().min(1).max(120).nullable().optional(),
    user_id: z.string().min(1).max(120).nullable().optional(),
    user_name: z.string().min(1).max(255).nullable().optional(),
    model: z.string().min(1).max(160),
    prompt_text: z.string().max(4000).nullable().optional(),
    assistant_text: z.string().max(8000).nullable().optional(),
    screen_path: z.string().max(255).nullable().optional(),
});

export type AiFeedbackRecordInput = z.output<typeof aiFeedbackRecordSchema>;

export const aiFeedbackQuerySchema = z.object({
    tenant_id: z.string().min(1).max(120).optional(),
    rating: aiFeedbackRatingSchema.optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
});

export function signAiUsagePayload(secret: string, body: Uint8Array): string {
    const digest = createHmac('sha256', secret).update(body).digest('hex');
    return `sha256=${digest}`;
}

export function verifyAiUsageSignature(
    secret: string | undefined,
    body: Uint8Array,
    signatureHeader: string | null,
): boolean {
    if (!secret || !signatureHeader) return false;
    const expected = Buffer.from(signAiUsagePayload(secret, body), 'utf8');
    const actual = Buffer.from(signatureHeader.trim(), 'utf8');
    if (expected.length !== actual.length) return false;
    return timingSafeEqual(expected, actual);
}
