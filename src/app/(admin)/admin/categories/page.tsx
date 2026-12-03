'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { Category } from '@/types/store';

export default function AdminCategoriesPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    void supabase
      .from('categories')
      .select('*')
      .order('sort_order')
      .then(({ data }) => setCategories((data ?? []) as Category[]));
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_category',
        name,
        slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        sort_order: Number(sortOrder) || 0,
        image_url: imageUrl || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: 'Save failed', description: data.error, variant: 'error' });
      return;
    }
    setCategories((prev) => [...prev, data.category]);
    setName('');
    setSlug('');
    setImageUrl('');
    pushToast({ title: 'Category saved', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Categories ({categories.length})</h1>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 grid gap-3 sm:grid-cols-4 items-end">
        <div>
          <label className="volt-label">Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="volt-input text-xs" />
        </div>
        <div>
          <label className="volt-label">Slug</label>
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="auto-from-name" className="volt-input text-xs font-mono" />
        </div>
        <div>
          <label className="volt-label">Sort Order</label>
          <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="volt-input text-xs" />
        </div>
        <button type="submit" className="rounded-xl bg-volt-orange py-2.5 px-4 text-xs font-bold text-white">
          Add Category
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-volt-border bg-slate-50 dark:bg-volt-surface">
            <tr>
              <th className="py-3 px-4">Order</th>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Slug</th>
              <th className="py-3 px-4">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-volt-border">
            {categories.map((c) => (
              <tr key={c.id}>
                <td className="py-2.5 px-4 font-mono">{c.sort_order}</td>
                <td className="py-2.5 px-4 font-semibold">{c.name}</td>
                <td className="py-2.5 px-4 font-mono text-slate-500">{c.slug}</td>
                <td className="py-2.5 px-4">{c.is_active ? 'Yes' : 'Hidden'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
