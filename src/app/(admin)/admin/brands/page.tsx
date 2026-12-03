'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { Brand } from '@/types/store';

export default function AdminBrandsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(true);

  useEffect(() => {
    void supabase
      .from('brands')
      .select('*')
      .order('name')
      .then(({ data }) => setBrands((data ?? []) as Brand[]));
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_brand',
        name,
        logo_url: logoUrl || null,
        is_featured: isFeatured,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: 'Save failed', description: data.error, variant: 'error' });
      return;
    }
    setBrands((prev) => [...prev, data.brand]);
    setName('');
    setLogoUrl('');
    pushToast({ title: 'Brand saved', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Brands ({brands.length})</h1>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 grid gap-3 sm:grid-cols-4 items-end">
        <div>
          <label className="volt-label">Brand Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="volt-input text-xs" />
        </div>
        <div>
          <label className="volt-label">Logo URL (Optional)</label>
          <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} className="volt-input text-xs" />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold pb-2.5">
          <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
          Featured on Homepage
        </label>
        <button type="submit" className="rounded-xl bg-volt-orange py-2.5 px-4 text-xs font-bold text-white">
          Add Brand
        </button>
      </form>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {brands.map((b) => (
          <div key={b.id} className="rounded-xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-3 text-center">
            <p className="font-display text-sm font-bold">{b.name}</p>
            <p className="text-[10px] text-slate-400 mt-1">{b.is_featured ? 'Featured' : 'Standard'}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
