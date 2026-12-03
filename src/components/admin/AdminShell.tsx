'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Boxes,
  Building2,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderTree,
  History,
  ImageIcon,
  LayoutDashboard,
  LayoutTemplate,
  Package,
  Settings,
  ShieldCheck,
  Tag,
  TicketPercent,
  Users,
  Zap,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { AdminPermissionKey, AdminRoleKey } from '@/types/store';

interface AdminShellProps {
  children: ReactNode;
  userEmail: string;
  adminRole: AdminRoleKey | null;
  permissions: Record<AdminPermissionKey, boolean>;
}

const NAV_ITEMS: Array<{
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  permission?: AdminPermissionKey;
}> = [
  { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { label: 'Products', href: '/admin/products', icon: Package, permission: 'products' },
  { label: 'Product Photos', href: '/admin/images', icon: ImageIcon, permission: 'photos' },
  { label: 'Categories', href: '/admin/categories', icon: FolderTree, permission: 'products' },
  { label: 'Brands', href: '/admin/brands', icon: Tag, permission: 'products' },
  { label: 'Homepage CMS', href: '/admin/homepage', icon: LayoutTemplate, permission: 'settings' },
  { label: 'Inventory', href: '/admin/inventory', icon: Boxes, permission: 'inventory' },
  { label: 'Orders', href: '/admin/orders', icon: ClipboardList, permission: 'orders' },
  { label: 'Wholesale B2B', href: '/admin/wholesale', icon: Building2, permission: 'wholesale' },
  { label: 'Quotations', href: '/admin/quotations', icon: FileText, permission: 'wholesale' },
  { label: 'Customers', href: '/admin/customers', icon: Users, permission: 'customers' },
  { label: 'Coupons', href: '/admin/coupons', icon: TicketPercent, permission: 'pricing' },
  { label: 'Import / Export', href: '/admin/import-export', icon: FileSpreadsheet, permission: 'products' },
  { label: 'Settings', href: '/admin/settings', icon: Settings, permission: 'settings' },
  { label: 'Roles & Access', href: '/admin/roles', icon: ShieldCheck, permission: 'roles' },
  { label: 'Audit Logs', href: '/admin/audit', icon: History, permission: 'audit' },
];

export function AdminShell({
  children,
  userEmail,
  adminRole,
  permissions,
}: AdminShellProps) {
  const pathname = usePathname();

  const allowedItems = NAV_ITEMS.filter(
    (item) =>
      !item.permission ||
      permissions[item.permission] ||
      adminRole === 'super_admin',
  );

  return (
    <div className="min-h-screen flex bg-slate-100 dark:bg-volt-deep text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-volt-border bg-white dark:bg-volt-navy">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-volt-border px-5">
          <Link href="/admin" className="flex items-center gap-2 font-display text-lg font-extrabold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-volt-orange text-white">
              <Zap className="h-4 w-4 fill-current" />
            </span>
            <span>VOLT Admin</span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {allowedItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-volt-navy text-white dark:bg-volt-orange'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-volt-surface'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 dark:border-volt-border p-4 text-xs space-y-2">
          <p className="truncate font-semibold">{userEmail}</p>
          <span className="inline-block rounded-full bg-volt-orange/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-volt-orange">
            {adminRole ?? 'admin'}
          </span>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-volt-border bg-white dark:bg-volt-navy px-4 sm:px-6">
          <div className="flex items-center gap-3 overflow-x-auto">
            <span className="md:hidden font-display font-bold text-sm">VOLT Admin</span>
            <div className="flex md:hidden items-center gap-2 text-xs">
              <Link href="/admin/products" className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold">Products</Link>
              <Link href="/admin/images" className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold">Photos</Link>
              <Link href="/admin/orders" className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold">Orders</Link>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-volt-border px-3 py-1.5 text-xs font-semibold hover:border-volt-orange transition"
            >
              <span>View Storefront</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
