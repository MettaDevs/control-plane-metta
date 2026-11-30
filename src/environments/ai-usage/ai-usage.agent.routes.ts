import type { Config } from '../../platform/config/index.ts';
import { base, HttpFailure } from '../../platform/http/index.ts';
import {
    aiUsageRecordSchema,
    verifyAiUsageSignature,
} from './ai-usage.schema.ts';
import { recordAiUsage } from './ai-usage.service.ts';

const webhookError = (status: number, error: string) =>
    new HttpFailure(status, { error });

// Menerima laporan penggunaan AI dari ai-runtime-metta yang ditandatangani HMAC-SHA256.
export function aiUsageAgentRoutes(config: Config) {
    return {
        recordAiUsageWebhook: base
            .route({
                method: 'POST',
                path: '/api/internal/v1/ai-usage',
                outputStructure: 'detailed',
            })
            .handler(async ({ context }) => {
                const body = await context.rawBody();
                const sig = context.request.headers.get('x-webhook-signature');
                if (
                    !verifyAiUsageSignature(
                        config.AI_USAGE_WEBHOOK_SECRET,
                        body,
                        sig,
                    )
                ) {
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
                const record = aiUsageRecordSchema.safeParse(parsedJson);
                if (!record.success) {
                    throw webhookError(422, 'usage_invalid');
                }
                const saved = await recordAiUsage(context.db, record.data);
                return {
                    status: 201,
                    headers: { 'Cache-Control': 'no-store' },
                    body: saved,
                };
            }),
    };
}
