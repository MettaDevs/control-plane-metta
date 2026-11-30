import { Blocks, Building2, Cpu, Package, Server, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// Menu konsol. Setiap operator memegang akses yang sama, jadi menunya ditulis di sini dan tidak disaring server.
// Hanya halaman yang sudah ada yang masuk menu.
export type NavigationGroup = {
    id: string;
    label: string;
    href: string;
    icon: LucideIcon;
    items: { id: string; label: string; href: string }[];
};

export const homePath = '/customers';

export const navigation: NavigationGroup[] = [
    {
        id: 'customers',
        label: 'Customer',
        href: '/customers',
        icon: Building2,
        items: [
            { id: 'customers', label: 'Daftar customer', href: '/customers' },
        ],
    },
    {
        id: 'catalog',
        label: 'Katalog',
        href: '/catalog/modules',
        icon: Blocks,
        items: [
            { id: 'modules', label: 'Module', href: '/catalog/modules' },
            {
                id: 'module-groups',
                label: 'Susunan module',
                href: '/catalog/module-groups',
            },
        ],
    },
    {
        id: 'sites',
        label: 'Server klien',
        href: '/sites',
        icon: Server,
        items: [{ id: 'sites', label: 'Daftar server klien', href: '/sites' }],
    },
    {
        id: 'runtime-hosts',
        label: 'Host runtime',
        href: '/runtime-hosts',
        icon: Cpu,
        items: [
            {
                id: 'runtime-hosts',
                label: 'Daftar host runtime',
                href: '/runtime-hosts',
            },
            {
                id: 'ai-usage',
                label: 'Penggunaan AI',
                href: '/ai-usage',
            },
        ],
    },
    {
        id: 'releases',
        label: 'Rilis',
        href: '/releases',
        icon: Package,
        items: [{ id: 'releases', label: 'Daftar rilis', href: '/releases' }],
    },
    {
        id: 'operators',
        label: 'Operator',
        href: '/operators',
        icon: Users,
        items: [
            { id: 'operators', label: 'Daftar operator', href: '/operators' },
        ],
    },
];
