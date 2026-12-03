'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { WholesaleApplication, WholesaleTier } from '@/types/store';

export default function AdminWholesalePage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [apps, setApps] = useState<WholesaleApplication[]>([]);
  const [tiers, setTiers] = useState<WholesaleTier[]>([]);

  useEffect(() => {
    void Promise.all([
      supabase.from('wholesale_applications').select('*').order('created_at', { ascending: false }),
      supabase.from('wholesale_tiers').select('*').order('sort_order'),
    ]).then(([aRes, tRes]) => {
      setApps((aRes.data ?? []) as WholesaleApplication[]);
      setTiers((tRes.data ?? []) as WholesaleTier[]);
    });
  }, []);

  const handleReview = async (
    appId: string,
    status: 'approved' | 'rejected' | 'suspended',
    tierId?: string | null,
  ) => {
    const res = await fetch('/api/admin/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'review_wholesale',
        application_id: appId,
        status,
        tier_id: tierId || tiers[0]?.id || null,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setApps((prev) => prev.map((a) => (a.id === appId ? data.application : a)));
      pushToast({ title: `Wholesale account ${status}`, variant: 'success' });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Wholesale Applications ({apps.length})</h1>

      {apps.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-10 text-center text-sm text-slate-500">
          No wholesale applications submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {apps.map((app) => (
            <div key={app.id} className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 text-xs">
                <p className="font-display text-base font-bold">{app.business_name}</p>
                <p className="font-mono text-slate-500">GSTIN: {app.gstin} • {app.contact_name} ({app.phone})</p>
                <p className="text-slate-500">{app.address}, {app.city}, {app.state} – {app.pincode}</p>
                <span className="inline-block rounded-full bg-slate-100 dark:bg-volt-surface px-2.5 py-0.5 text-[10px] font-bold uppercase">
                  {app.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {tiers.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => void handleReview(app.id, 'approved', tier.id)}
                    className="rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-700"
                  >
                    Approve ({tier.name})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void handleReview(app.id, 'rejected')}
                  className="rounded-xl bg-red-600 px-3 py-2 font-bold text-white"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
