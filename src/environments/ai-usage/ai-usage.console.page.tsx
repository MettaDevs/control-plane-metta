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

    return (
        <ListPageLayout header={<RecordActionBar title="Penggunaan AI" />}>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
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
        </ListPageLayout>
    );
}

export const page = definePage({
    path: '/ai-usage',
    layout: 'app',
    title: 'Penggunaan AI',
    component: AiUsagePage,
});
