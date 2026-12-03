import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminAuditPage() {
  const supabase = await createClient();
  const { data: logs } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Audit Logs</h1>
      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-volt-border bg-slate-50 dark:bg-volt-surface">
            <tr>
              <th className="py-3 px-4">Time</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Entity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-volt-border">
            {(logs ?? []).map((log) => (
              <tr key={log.id}>
                <td className="py-2.5 px-4 text-slate-500">{new Date(log.created_at).toLocaleString('en-IN')}</td>
                <td className="py-2.5 px-4">{log.actor_email || 'System'} ({log.actor_role})</td>
                <td className="py-2.5 px-4 font-mono font-bold">{log.action}</td>
                <td className="py-2.5 px-4 font-mono">{log.entity_type} {log.entity_id ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
