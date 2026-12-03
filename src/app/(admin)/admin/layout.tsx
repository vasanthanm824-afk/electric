import type { ReactNode } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { getServerSessionContext } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const ctx = await getServerSessionContext();

  if (!ctx.user) {
    redirect('/login?next=/admin');
  }

  if (!ctx.isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
        <div className="max-w-md w-full rounded-2xl border border-red-200 bg-white p-8 text-center shadow-card space-y-4">
          <ShieldAlert className="mx-auto h-12 w-12 text-red-500" />
          <h1 className="font-display text-2xl font-extrabold text-volt-navy">403 — Admin Access Required</h1>
          <p className="text-sm text-slate-600">
            Signed in as <strong>{ctx.user.email}</strong>, which does not have an active Admin role.
          </p>
          <p className="text-xs text-slate-500">
            Ask a Super Admin to assign a role or run <code>npm run bootstrap:admin</code> with your UID.
          </p>
          <Link
            href="/"
            className="inline-block rounded-xl bg-volt-navy px-5 py-2.5 text-xs font-bold text-white"
          >
            Return to Storefront
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdminShell
      userEmail={ctx.user.email ?? ''}
      adminRole={ctx.adminRole}
      permissions={ctx.permissions}
    >
      {children}
    </AdminShell>
  );
}
