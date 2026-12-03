import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  const supabase = await createClient();
  const { data: profiles } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Customers ({profiles?.length ?? 0})</h1>
      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-volt-border bg-slate-50 dark:bg-volt-surface">
            <tr>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Phone</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-volt-border">
            {(profiles ?? []).map((p) => (
              <tr key={p.id}>
                <td className="py-2.5 px-4 font-semibold">{p.full_name || 'Unnamed User'}</td>
                <td className="py-2.5 px-4 font-mono">{p.phone || '—'}</td>
                <td className="py-2.5 px-4 uppercase font-bold">{p.role}</td>
                <td className="py-2.5 px-4 text-slate-500">{new Date(p.created_at).toLocaleDateString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
