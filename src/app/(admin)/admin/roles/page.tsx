'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';

interface UserRoleRow {
  user_id: string;
  role_key: string;
  is_active: boolean;
}

export default function AdminRolesPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [roles, setRoles] = useState<UserRoleRow[]>([]);
  const [userId, setUserId] = useState('');
  const [roleKey, setRoleKey] = useState('staff');

  useEffect(() => {
    void supabase.from('user_roles').select('*').then(({ data }) => setRoles((data ?? []) as UserRoleRow[]));
  }, []);

  const handleAssign = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'assign_role', user_id: userId.trim(), role_key: roleKey }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: 'Role assignment blocked', description: data.error, variant: 'error' });
      return;
    }
    pushToast({ title: 'Admin role assigned', variant: 'success' });
    const { data: refreshed } = await supabase.from('user_roles').select('*');
    setRoles((refreshed ?? []) as UserRoleRow[]);
    setUserId('');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Admin Roles &amp; RBAC (Super Admin Only)</h1>

      <form onSubmit={handleAssign} className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 grid gap-3 sm:grid-cols-3 items-end">
        <div>
          <label className="volt-label">User Auth UUID</label>
          <input required value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="uuid from Supabase Auth" className="volt-input text-xs font-mono" />
        </div>
        <div>
          <label className="volt-label">Role</label>
          <select value={roleKey} onChange={(e) => setRoleKey(e.target.value)} className="volt-input text-xs">
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin</option>
            <option value="inventory_manager">Inventory Manager</option>
            <option value="order_manager">Order Manager</option>
            <option value="staff">Staff</option>
          </select>
        </div>
        <button type="submit" className="rounded-xl bg-volt-orange py-2.5 px-4 text-xs font-bold text-white">
          Assign Role
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-volt-border bg-slate-50 dark:bg-volt-surface">
            <tr>
              <th className="py-3 px-4">User ID</th>
              <th className="py-3 px-4">Role Key</th>
              <th className="py-3 px-4">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-volt-border">
            {roles.map((r) => (
              <tr key={r.user_id}>
                <td className="py-2.5 px-4 font-mono">{r.user_id}</td>
                <td className="py-2.5 px-4 font-bold uppercase">{r.role_key}</td>
                <td className="py-2.5 px-4">{r.is_active ? 'Active' : 'Disabled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
