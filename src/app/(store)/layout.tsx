import type { ReactNode } from 'react';
import { CartDrawer } from '@/components/layout/CartDrawer';
import { StoreFooter } from '@/components/layout/StoreFooter';
import { StoreHeader } from '@/components/layout/StoreHeader';
import { CompareBar } from '@/components/product/CompareBar';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { createClient } from '@/lib/supabase/server';
import type { BusinessSettings, Category, HomepageContentRow } from '@/types/store';

export const dynamic = 'force-dynamic';

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();

  const [catsRes, bizRes, hpRes] = await Promise.all([
    supabase
      .from('categories')
      .select('*, products(count)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('homepage_content').select('*').eq('id', 1).maybeSingle(),
  ]);

  const categories = (catsRes.data ?? []).map((row) => {
    const { products, ...cat } = row as Category & { products?: Array<{ count: number }> };
    return {
      ...cat,
      productCount: products?.[0]?.count ?? 0,
    };
  });

  const businessSettings = (bizRes.data as BusinessSettings | null) ?? null;
  const homepage = (hpRes.data as HomepageContentRow | null) ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6FA] text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-volt-orange focus:px-4 focus:py-2 focus:text-white focus:font-semibold"
      >
        Skip to main content
      </a>

      <StoreHeader
        categories={categories}
        businessSettings={businessSettings}
        announcementText={homepage?.announcement_text}
        announcementActive={homepage?.announcement_active ?? true}
      />

      <main id="main-content" className="flex-1">
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>

      <StoreFooter businessSettings={businessSettings} />
      <CartDrawer />
      <CompareBar />
    </div>
  );
}
