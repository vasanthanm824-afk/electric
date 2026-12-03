import { Suspense } from 'react';
import { CatalogBrowser } from '@/components/store/CatalogBrowser';
import {
  fetchBrands,
  fetchCategories,
  fetchPriceBounds,
  fetchProducts,
} from '@/services/catalogService';
import type { ProductSortOption } from '@/types/store';

export const dynamic = 'force-dynamic';

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === 'string' ? sp[k] : undefined);

  const query = str('q');
  const categorySlug = str('category');
  const brandsParam = str('brands');
  const brandsList = brandsParam ? brandsParam.split(',').filter(Boolean) : undefined;
  const minPrice = str('minPrice') ? Number(str('minPrice')) : undefined;
  const maxPrice = str('maxPrice') ? Number(str('maxPrice')) : undefined;
  const inStockOnly = str('inStock') === 'true';
  const dealsOnly = str('deals') === 'true';
  const sort = (str('sort') as ProductSortOption) || 'popularity';
  const page = Math.max(1, Number(str('page') ?? '1') || 1);

  const [initialResult, categories, brands, priceBounds] = await Promise.all([
    fetchProducts({
      query,
      categorySlug,
      brands: brandsList,
      minPrice,
      maxPrice,
      inStockOnly,
      dealsOnly,
      sort,
      page,
      pageSize: 20,
    }),
    fetchCategories(),
    fetchBrands(),
    fetchPriceBounds(),
  ]);

  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">Loading catalog...</div>}>
      <CatalogBrowser
        initialResult={initialResult}
        categories={categories}
        brands={brands}
        priceBounds={priceBounds}
      />
    </Suspense>
  );
}
