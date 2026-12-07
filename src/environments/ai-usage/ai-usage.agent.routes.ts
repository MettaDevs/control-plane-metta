import type { z } from 'zod';
import type { Config } from '../../platform/config/index.ts';
import type { Context } from '../../platform/http/index.ts';
import { base, HttpFailure } from '../../platform/http/index.ts';
import {
    aiFeedbackRecordSchema,
    aiUsageRecordSchema,
    verifyAiUsageSignature,
} from './ai-usage.schema.ts';
import { recordAiFeedback, recordAiUsage } from './ai-usage.service.ts';

const webhookError = (status: number, error: string) =>
    new HttpFailure(status, { error });

async function handleSignedWebhook<S extends z.ZodType>(
    config: Config,
    context: Context,
    schema: S,
    invalidCode: string,
    save: (data: z.output<S>) => Promise<{ id: string }>,
) {
    const body = await context.rawBody();
    const sig = context.request.headers.get('x-webhook-signature');
    if (!verifyAiUsageSignature(config.AI_USAGE_WEBHOOK_SECRET, body, sig)) {
        throw webhookError(401, 'signature_invalid');
    }
    let parsedJson: unknown;
    try {
        parsedJson = body.length
            ? JSON.parse(new TextDecoder().decode(body))
            : {};
    } catch {
        throw webhookError(400, 'body_invalid');
    }
    const record = schema.safeParse(parsedJson);
    if (!record.success) {
        throw webhookError(422, invalidCode);
    }
    const saved = await save(record.data);
    return {
        status: 201 as const,
        headers: { 'Cache-Control': 'no-store' },
        body: saved,
    };
}

// Menerima laporan penggunaan dan evaluasi AI dari ai-runtime-metta yang ditandatangani HMAC-SHA256.
export function aiUsageAgentRoutes(config: Config) {
    return {
        recordAiUsageWebhook: base
            .route({
                method: 'POST',
                path: '/api/internal/v1/ai-usage',
                outputStructure: 'detailed',
            })
            .handler(({ context }) =>
                handleSignedWebhook(
                    config,
                    context,
                    aiUsageRecordSchema,
                    'usage_invalid',
                    (data) => recordAiUsage(context.db, data),
                ),
            ),
        recordAiFeedbackWebhook: base
            .route({
                method: 'POST',
                path: '/api/internal/v1/ai-feedback',
                outputStructure: 'detailed',
            })
            .handler(({ context }) =>
                handleSignedWebhook(
                    config,
                    context,
                    aiFeedbackRecordSchema,
                    'feedback_invalid',
                    (data) => recordAiFeedback(context.db, data),
                ),
            ),
    };
}
