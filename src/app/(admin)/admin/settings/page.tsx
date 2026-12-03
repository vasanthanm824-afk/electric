'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { BusinessSettings } from '@/types/store';

export default function AdminSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [form, setForm] = useState<BusinessSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase
      .from('business_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => setForm((data as BusinessSettings | null) ?? null));
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_settings', settings: form }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ title: 'Save failed', description: data.error, variant: 'error' });
        return;
      }
      setForm(data.settings);
      pushToast({ title: 'Business & tax settings saved', variant: 'success' });
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <p className="text-sm text-slate-500">Loading settings...</p>;

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Website &amp; Business Settings</h1>
          <p className="text-xs text-slate-500">
            Stored in Supabase <code>business_settings</code> — never hardcoded. Updates reflect immediately on the storefront &amp; GST invoices.
          </p>
        </div>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-volt-orange px-5 py-2.5 text-xs font-bold text-white">
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="volt-label">Business Name</label>
          <input value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">Tagline</label>
          <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">Domain</label>
          <input value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">Phone</label>
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">WhatsApp Number (with country code)</label>
          <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">Support Email</label>
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="volt-input" />
        </div>
        <div className="sm:col-span-2">
          <label className="volt-label">Store / Registered Address</label>
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">Business State (for CGST/SGST vs IGST)</label>
          <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">GSTIN</label>
          <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} className="volt-input font-mono" />
        </div>
        <div>
          <label className="volt-label">Free Shipping Threshold (₹)</label>
          <input type="number" value={form.free_shipping_threshold} onChange={(e) => setForm({ ...form, free_shipping_threshold: Number(e.target.value) })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">Default Shipping Charge (₹)</label>
          <input type="number" value={form.default_shipping_charge} onChange={(e) => setForm({ ...form, default_shipping_charge: Number(e.target.value) })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">Default GST Rate (%)</label>
          <input type="number" value={form.default_gst_rate} onChange={(e) => setForm({ ...form, default_gst_rate: Number(e.target.value) })} className="volt-input" />
        </div>
        <div>
          <label className="volt-label">Invoice Prefix</label>
          <input value={form.invoice_prefix} onChange={(e) => setForm({ ...form, invoice_prefix: e.target.value })} className="volt-input font-mono" />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold sm:col-span-2">
          <input type="checkbox" checked={form.cod_enabled} onChange={(e) => setForm({ ...form, cod_enabled: e.target.checked })} />
          Enable Cash on Delivery (COD) on Storefront Checkout
        </label>
      </div>
    </form>
  );
}
