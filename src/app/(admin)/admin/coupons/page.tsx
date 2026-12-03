'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { Coupon } from '@/types/store';

export default function AdminCouponsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('10');
  const [minOrder, setMinOrder] = useState('500');

  useEffect(() => {
    void supabase
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => setCoupons((data ?? []) as Coupon[]));
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_coupon',
        code,
        discount_type: type,
        discount_value: Number(value),
        min_order_value: Number(minOrder),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setCoupons((prev) => [data.coupon, ...prev.filter((c) => c.code !== data.coupon.code)]);
      setCode('');
      pushToast({ title: `Coupon ${data.coupon.code} saved`, variant: 'success' });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Coupons &amp; Discounts</h1>
      <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 grid gap-3 sm:grid-cols-5 items-end">
        <div>
          <label className="volt-label">Code</label>
          <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="VOLT20" className="volt-input text-xs font-mono" />
        </div>
        <div>
          <label className="volt-label">Type</label>
          <select value={type} onChange={(e) => setType(e.target.value as 'percent' | 'fixed')} className="volt-input text-xs">
            <option value="percent">Percent (%)</option>
            <option value="fixed">Fixed (₹)</option>
          </select>
        </div>
        <div>
          <label className="volt-label">Value</label>
          <input type="number" required value={value} onChange={(e) => setValue(e.target.value)} className="volt-input text-xs" />
        </div>
        <div>
          <label className="volt-label">Min Order (₹)</label>
          <input type="number" required value={minOrder} onChange={(e) => setMinOrder(e.target.value)} className="volt-input text-xs" />
        </div>
        <button type="submit" className="rounded-xl bg-volt-orange py-2.5 px-4 text-xs font-bold text-white">
          Save Coupon
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-volt-border bg-slate-50 dark:bg-volt-surface">
            <tr>
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Discount</th>
              <th className="py-3 px-4">Min Order</th>
              <th className="py-3 px-4">Used</th>
              <th className="py-3 px-4">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-volt-border">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="py-2.5 px-4 font-mono font-bold">{c.code}</td>
                <td className="py-2.5 px-4">{c.discount_type === 'percent' ? `${c.discount_value}%` : `₹${c.discount_value}`}</td>
                <td className="py-2.5 px-4">₹{c.min_order_value}</td>
                <td className="py-2.5 px-4">{c.used_count}</td>
                <td className="py-2.5 px-4">{c.is_active ? 'Active' : 'Inactive'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
