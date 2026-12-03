'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { HeroBannerConfig, PromoOfferConfig } from '@/types/store';

export default function AdminHomepagePage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementActive, setAnnouncementActive] = useState(true);
  const [heroBanners, setHeroBanners] = useState<HeroBannerConfig[]>([]);
  const [promoOffers, setPromoOffers] = useState<PromoOfferConfig[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase
      .from('homepage_content')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setAnnouncementText(data.announcement_text);
        setAnnouncementActive(data.announcement_active);
        setHeroBanners(Array.isArray(data.hero_banners) ? (data.hero_banners as unknown as HeroBannerConfig[]) : []);
        setPromoOffers(Array.isArray(data.promo_offers) ? (data.promo_offers as unknown as PromoOfferConfig[]) : []);
      });
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_homepage',
          announcement_text: announcementText,
          announcement_active: announcementActive,
          hero_banners: heroBanners,
          promo_offers: promoOffers,
        }),
      });
      if (res.ok) {
        pushToast({ title: 'Homepage updated & live storefront refreshed', variant: 'success' });
      } else {
        const d = await res.json();
        pushToast({ title: 'Save failed', description: d.error, variant: 'error' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Homepage Content Manager</h1>
          <p className="text-xs text-slate-500">Edit announcement bar, hero banners, and promotional cards without redeploying.</p>
        </div>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-volt-orange px-5 py-2.5 text-xs font-bold text-white">
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Publish Homepage'}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Top Announcement Bar</h2>
        <label className="flex items-center gap-2 text-xs font-semibold">
          <input type="checkbox" checked={announcementActive} onChange={(e) => setAnnouncementActive(e.target.checked)} />
          Show Announcement Bar
        </label>
        <input value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} className="volt-input text-xs" />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Hero Banners ({heroBanners.length})</h2>
          <button
            type="button"
            onClick={() =>
              setHeroBanners((prev) => [
                ...prev,
                { title: 'Power Your World with VOLT', subtitle: 'Premium Electrical Products at Best Prices', ctaLabel: 'Shop Now', ctaHref: '/products', imageUrl: null },
              ])
            }
            className="inline-flex items-center gap-1 rounded-lg bg-volt-navy px-3 py-1.5 text-xs font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Slide
          </button>
        </div>

        {heroBanners.map((b, idx) => (
          <div key={idx} className="rounded-xl border border-slate-200 dark:border-volt-border p-4 grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Title"
              value={b.title}
              onChange={(e) => setHeroBanners((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))}
              className="volt-input text-xs"
            />
            <input
              placeholder="Subtitle"
              value={b.subtitle}
              onChange={(e) => setHeroBanners((prev) => prev.map((x, i) => (i === idx ? { ...x, subtitle: e.target.value } : x)))}
              className="volt-input text-xs"
            />
            <input
              placeholder="CTA Label"
              value={b.ctaLabel}
              onChange={(e) => setHeroBanners((prev) => prev.map((x, i) => (i === idx ? { ...x, ctaLabel: e.target.value } : x)))}
              className="volt-input text-xs"
            />
            <div className="flex gap-2">
              <input
                placeholder="CTA Link (/products)"
                value={b.ctaHref}
                onChange={(e) => setHeroBanners((prev) => prev.map((x, i) => (i === idx ? { ...x, ctaHref: e.target.value } : x)))}
                className="volt-input text-xs"
              />
              <button
                type="button"
                onClick={() => setHeroBanners((prev) => prev.filter((_, i) => i !== idx))}
                className="text-slate-400 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </form>
  );
}
