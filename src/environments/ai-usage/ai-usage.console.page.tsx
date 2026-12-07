import { Badge } from '@control-plane-metta/ui/badge';
import { Card, CardContent } from '@control-plane-metta/ui/card';
import { DataTable, DataTableText } from '@control-plane-metta/ui/data-table';
import { ListPageLayout } from '@control-plane-metta/ui/list-page-layout';
import { RecordActionBar } from '@control-plane-metta/ui/record-action-bar';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { definePage, orpc } from '../../platform/shell/index.ts';

function formatNumber(value: number): string {
    return new Intl.NumberFormat('id-ID').format(value);
}

function formatUsd(value: number): string {
    return `$${value.toFixed(6)}`;
}

// Ringkasan penggunaan AI mentah dari ai-runtime-metta per tenant, lingkungan, dan model.
function AiUsagePage(): ReactNode {
    const { data } = useSuspenseQuery(
        orpc.getAiUsageSummary.queryOptions({ input: {} }),
    );
    const { data: feedback } = useSuspenseQuery(
        orpc.getAiFeedbackSummary.queryOptions({ input: { limit: 50 } }),
    );

    return (
        <ListPageLayout
            header={<RecordActionBar title="Penggunaan & Evaluasi AI" />}
        >
            <div className="mb-4 grid gap-3 sm:grid-cols-4">
                <Card>
                    <CardContent className="pt-4">
                        <div className="text-xs text-muted-foreground">
                            Total turn
                        </div>
                        <div className="mt-1 text-2xl font-semibold tabular-nums">
                            {formatNumber(data.total_turns)}
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="pt-4">
                        <div className="text-xs text-muted-foreground">
                            Total token
                        </div>
                        <div className="mt-1 text-2xl font-semibold tabular-nums">
                            {formatNumber(data.total_tokens)}
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="pt-4">
                        <div className="text-xs text-muted-foreground">
                            Biaya penyedia (USD)
                        </div>
                        <div className="mt-1 text-2xl font-semibold tabular-nums">
                            {formatUsd(data.total_raw_cost_usd)}
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="pt-4">
                        <div className="text-xs text-muted-foreground">
                            Evaluasi CoMetta (👍 / 👎)
                        </div>
                        <div className="mt-1 flex items-baseline gap-2 text-2xl font-semibold tabular-nums">
                            <span>
                                {formatNumber(feedback.thumbs_up)} /{' '}
                                {formatNumber(feedback.thumbs_down)}
                            </span>
                            {feedback.satisfaction_pct !== null && (
                                <span className="text-xs font-normal text-muted-foreground">
                                    ({feedback.satisfaction_pct}% puas)
                                </span>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
            <DataTable
                data={data.breakdown}
                getRowKey={(row) =>
                    `${row.tenant_id ?? ''}|${row.environment_id ?? ''}|${row.model}|${row.provider ?? ''}|${String(row.is_byok)}`
                }
                emptyMessage="Belum ada catatan penggunaan AI."
                columns={[
                    {
                        id: 'tenant_id',
                        header: 'Tenant',
                        cell: (row) => (
                            <DataTableText>
                                {row.tenant_id ?? '-'}
                            </DataTableText>
                        ),
                        minWidth: 160,
                    },
                    {
                        id: 'environment_id',
                        header: 'Lingkungan',
                        cell: (row) => (
                            <DataTableText>
                                {row.environment_id ?? '-'}
                            </DataTableText>
                        ),
                    },
                    {
                        id: 'model',
                        header: 'Model',
                        cell: (row) => (
                            <DataTableText>{row.model}</DataTableText>
                        ),
                        minWidth: 180,
                    },
                    {
                        id: 'provider',
                        header: 'Penyedia',
                        cell: (row) => (
                            <DataTableText>{row.provider ?? '-'}</DataTableText>
                        ),
                    },
                    {
                        id: 'is_byok',
                        header: 'Kunci',
                        cell: (row) => (
                            <Badge
                                variant={row.is_byok ? 'outline' : 'secondary'}
                            >
                                {row.is_byok ? 'BYOK' : 'Dikelola'}
                            </Badge>
                        ),
                    },
                    {
                        id: 'turns',
                        header: 'Turn',
                        cell: (row) => (
                            <DataTableText>
                                {formatNumber(row.turns)}
                            </DataTableText>
                        ),
                    },
                    {
                        id: 'prompt_tokens',
                        header: 'Prompt',
                        cell: (row) => (
                            <DataTableText>
                                {formatNumber(row.prompt_tokens)}
                            </DataTableText>
                        ),
                    },
                    {
                        id: 'completion_tokens',
                        header: 'Completion',
                        cell: (row) => (
                            <DataTableText>
                                {formatNumber(row.completion_tokens)}
                            </DataTableText>
                        ),
                    },
                    {
                        id: 'cached_tokens',
                        header: 'Cached',
                        cell: (row) => (
                            <DataTableText>
                                {formatNumber(row.cached_tokens)}
                            </DataTableText>
                        ),
                    },
                    {
                        id: 'total_tokens',
                        header: 'Total token',
                        cell: (row) => (
                            <DataTableText>
                                {formatNumber(row.total_tokens)}
                            </DataTableText>
                        ),
                    },
                    {
                        id: 'raw_cost_usd',
                        header: 'Biaya (USD)',
                        cell: (row) => (
                            <DataTableText>
                                {formatUsd(row.raw_cost_usd)}
                            </DataTableText>
                        ),
                    },
                ]}
            />
            <div className="mt-6 space-y-2">
                <h2 className="text-sm font-semibold text-foreground">
                    Evaluasi Respons CoMetta Terbaru
                </h2>
                <DataTable
                    data={feedback.items}
                    getRowKey={(row) => row.id}
                    emptyMessage="Belum ada evaluasi thumbs up atau thumbs down dari pengguna."
                    columns={[
                        {
                            id: 'rating',
                            header: 'Nilai',
                            cell: (row) => (
                                <Badge
                                    variant={
                                        row.rating === 'up'
                                            ? 'secondary'
                                            : 'destructive'
                                    }
                                >
                                    {row.rating === 'up'
                                        ? '👍 Baik'
                                        : '👎 Kurang'}
                                </Badge>
                            ),
                            minWidth: 100,
                        },
                        {
                            id: 'tenant_id',
                            header: 'Tenant',
                            cell: (row) => (
                                <DataTableText>
                                    {row.tenant_id ?? '-'}
                                </DataTableText>
                            ),
                            minWidth: 140,
                        },
                        {
                            id: 'user_name',
                            header: 'Pengguna',
                            cell: (row) => (
                                <DataTableText>
                                    {row.user_name ?? row.user_id ?? '-'}
                                </DataTableText>
                            ),
                            minWidth: 120,
                        },
                        {
                            id: 'screen_path',
                            header: 'Halaman',
                            cell: (row) => (
                                <DataTableText>
                                    {row.screen_path ?? '-'}
                                </DataTableText>
                            ),
                            minWidth: 140,
                        },
                        {
                            id: 'model',
                            header: 'Model',
                            cell: (row) => (
                                <DataTableText>{row.model}</DataTableText>
                            ),
                            minWidth: 150,
                        },
                        {
                            id: 'prompt_text',
                            header: 'Pertanyaan',
                            cell: (row) => (
                                <DataTableText>
                                    {row.prompt_text ?? '-'}
                                </DataTableText>
                            ),
                            minWidth: 200,
                        },
                        {
                            id: 'assistant_text',
                            header: 'Jawaban CoMetta',
                            cell: (row) => (
                                <DataTableText>
                                    {row.assistant_text ?? '-'}
                                </DataTableText>
                            ),
                            minWidth: 240,
                        },
                        {
                            id: 'updated_at',
                            header: 'Waktu',
                            cell: (row) => (
                                <DataTableText>{row.updated_at}</DataTableText>
                            ),
                            minWidth: 140,
                        },
                    ]}
                />
            </div>
        </ListPageLayout>
    );
}

export const page = definePage({
    path: '/ai-usage',
    layout: 'app',
    title: 'Penggunaan AI',
    component: AiUsagePage,
});
