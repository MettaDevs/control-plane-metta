import type { ConsoleSession } from '../../platform/operator-identity/index.console.ts';
import {
    aiFeedbackQuerySchema,
    aiUsageQuerySchema,
} from './ai-usage.schema.ts';
import { summarizeAiFeedback, summarizeAiUsage } from './ai-usage.service.ts';

export function aiUsageConsoleRoutes(session: ConsoleSession) {
    const { operatorProcedure } = session;
    return {
        getAiUsageSummary: operatorProcedure
            .route({ method: 'GET', path: '/api/v1/ai-usage' })
            .input(aiUsageQuerySchema)
            .handler(async ({ context, input }) =>
                summarizeAiUsage(context.db, {
                    tenantId: input.tenant_id,
                    environmentId: input.environment_id,
                }),
            ),
        getAiFeedbackSummary: operatorProcedure
            .route({ method: 'GET', path: '/api/v1/ai-feedback' })
            .input(aiFeedbackQuerySchema)
            .handler(async ({ context, input }) =>
                summarizeAiFeedback(context.db, {
                    tenantId: input.tenant_id,
                    rating: input.rating,
                    limit: input.limit,
                }),
            ),
    };
}
