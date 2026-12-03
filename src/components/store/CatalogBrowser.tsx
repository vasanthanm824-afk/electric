'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { QuickViewModal } from '@/components/product/QuickViewModal';
import { ProductCardSkeleton } from '@/components/ui/Skeleton';
import {
  fetchProducts,
  type CategoryWithCount,
  type PaginatedProductsResult,
} from '@/services/catalogService';
import type { BrandWithCount, ProductSortOption, ProductWithDetails } from '@/types/store';

interface CatalogBrowserProps {
  initialResult: PaginatedProductsResult;
  categories: CategoryWithCount[];
  brands: BrandWithCount[];
  priceBounds: { min: number; max: number };
}

export function CatalogBrowser({
  initialResult,
  categories,
  brands,
  priceBounds,
}: CatalogBrowserProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [result, setResult] = useState<PaginatedProductsResult>(initialResult);
  const [loading, setLoading] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductWithDetails | null>(null);

  const query = searchParams.get('q') ?? '';
  const categorySlug = searchParams.get('category') ?? '';
  const brandsParam = searchParams.get('brands') ?? '';
  const selectedBrands = brandsParam ? brandsParam.split(',').filter(Boolean) : [];
  const inStockOnly = searchParams.get('inStock') === 'true';
  const dealsOnly = searchParams.get('deals') === 'true';
  const sort = (searchParams.get('sort') as ProductSortOption) || 'popularity';
  const minPrice = searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : undefined;
  const maxPrice = searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : undefined;
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [localSearch, setLocalSearch] = useState(query);
  const [localMinPrice, setLocalMinPrice] = useState(minPrice ? String(minPrice) : '');
  const [localMaxPrice, setLocalMaxPrice] = useState(maxPrice ? String(maxPrice) : '');

  useEffect(() => {
    setLocalSearch(query);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProducts({
      query: query || undefined,
      categorySlug: categorySlug || undefined,
      brands: selectedBrands.length > 0 ? selectedBrands : undefined,
      minPrice,
      maxPrice,
      inStockOnly,
      dealsOnly,
      sort,
      page,
      pageSize: 20,
    })
      .then((res) => {
        if (active) setResult(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, categorySlug, brandsParam, inStockOnly, dealsOnly, sort, minPrice, maxPrice, page]);

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams.toString());
    if (resetPage) next.delete('page');
    for (const [k, v] of Object.entries(updates)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    router.push(qs ? `/products?${qs}` : '/products');
  };

  const toggleBrand = (brandName: string) => {
    const set = new Set(selectedBrands);
    if (set.has(brandName)) set.delete(brandName);
    else set.add(brandName);
    updateParams({ brands: set.size > 0 ? Array.from(set).join(',') : null });
  };

  const clearAll = () => {
    setLocalSearch('');
    setLocalMinPrice('');
    setLocalMaxPrice('');
    router.push('/products');
  };

  const totalPages = Math.max(1, Math.ceil(result.totalCount / result.pageSize));

  const FilterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-bold uppercase tracking-wider text-volt-navy flex items-center gap-1.5">
          <Filter className="h-4 w-4 text-volt-orange" /> Filters
        </h2>
        {(categorySlug || selectedBrands.length > 0 || inStockOnly || dealsOnly || minPrice || maxPrice || query) && (
          <button
            type="button"
            onClick={clearAll}
            className="text-xs font-semibold text-volt-orange hover:underline"
          >
            Reset All
          </button>
        )}
      </div>

      {/* Availability & Deals */}
      <div className="space-y-2 border-t border-slate-200 pt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Quick Filters</p>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => updateParams({ inStock: e.target.checked ? 'true' : null })}
            className="h-4 w-4 rounded border-slate-300 text-volt-orange focus:ring-volt-orange"
          />
          <span>In Stock Only</span>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={dealsOnly}
            onChange={(e) => updateParams({ deals: e.target.checked ? 'true' : null })}
            className="h-4 w-4 rounded border-slate-300 text-volt-orange focus:ring-volt-orange"
          />
          <span>Discounted Deals</span>
        </label>
      </div>

      {/* Price Range */}
      <div className="space-y-2.5 border-t border-slate-200 pt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Price Range (₹{priceBounds.min} – ₹{priceBounds.max})
        </p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={localMinPrice}
            onChange={(e) => setLocalMinPrice(e.target.value)}
            placeholder="Min ₹"
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <input
            type="number"
            min={0}
            value={localMaxPrice}
            onChange={(e) => setLocalMaxPrice(e.target.value)}
            placeholder="Max ₹"
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() =>
            updateParams({
              minPrice: localMinPrice.trim() || null,
              maxPrice: localMaxPrice.trim() || null,
            })
          }
          className="w-full rounded-lg bg-volt-navy py-1.5 text-xs font-semibold text-white hover:bg-volt-surface transition"
        >
          Apply Price
        </button>
      </div>

      {/* Categories */}
      <div className="space-y-2 border-t border-slate-200 pt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Category</p>
        <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
          <button
            type="button"
            onClick={() => updateParams({ category: null })}
            className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
              !categorySlug ? 'bg-volt-navy text-white font-semibold' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span>All Categories</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParams({ category: cat.slug })}
              className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                categorySlug === cat.slug
                  ? 'bg-volt-orange text-white font-semibold'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="truncate">{cat.name}</span>
              <span className="ml-1 font-mono text-[10px] opacity-75">{cat.productCount}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Brands */}
      <div className="space-y-2 border-t border-slate-200 pt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Brands</p>
        <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
          {brands.map((brand) => (
            <label
              key={brand.name}
              className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer hover:text-volt-navy"
            >
              <span className="flex items-center gap-2 truncate">
                <input
                  type="checkbox"
                  checked={selectedBrands.includes(brand.name)}
                  onChange={() => toggleBrand(brand.name)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-volt-orange focus:ring-volt-orange"
                />
                <span className="truncate">{brand.name}</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400">{brand.count}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Header & Sort/Search Controls */}
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-volt-navy">
            {categorySlug
              ? categories.find((c) => c.slug === categorySlug)?.name ?? 'Catalog'
              : dealsOnly
                ? 'Electrical Deals & Offers'
                : 'Electrical Product Catalog'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Showing {result.items.length} of {result.totalCount} published electrical items
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParams({ q: localSearch.trim() || null });
            }}
            className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-slate-50"
          >
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter by name, SKU, brand..."
              className="bg-transparent px-3 py-2 text-xs focus:outline-none w-44 sm:w-56"
            />
            <button type="submit" aria-label="Filter search" className="bg-volt-navy px-3 py-2 text-white">
              <Search className="h-3.5 w-3.5" />
            </button>
          </form>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-volt-navy focus:border-volt-orange focus:outline-none"
          >
            <option value="popularity">Sort: Popularity</option>
            <option value="discount">Sort: Highest Discount</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Sort: Newest</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex lg:hidden items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-volt-navy"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-volt-orange" />
            Filters
          </button>
        </div>
      </div>

      {/* Main Content: Desktop Sidebar + Product Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-28 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            {FilterPanel}
          </div>
        </aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : result.items.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
              <p className="font-display text-lg font-bold text-volt-navy">No matching products found</p>
              <p className="mt-1 text-sm text-slate-500">
                Try clearing some filters or searching by another SKU or brand.
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="mt-4 rounded-xl bg-volt-orange px-5 py-2.5 text-sm font-semibold text-white hover:bg-volt-orange-hover transition"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
                {result.items.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParams({ page: String(page - 1) }, false)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-volt-navy disabled:opacity-40 hover:border-volt-orange"
                  >
                    Previous
                  </button>
                  <span className="px-3 text-xs font-semibold text-slate-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateParams({ page: String(page + 1) }, false)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-volt-navy disabled:opacity-40 hover:border-volt-orange"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="font-display text-base font-bold text-volt-navy">Filter Products</span>
              <button type="button" onClick={() => setMobileFiltersOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}

      <QuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </div>
  );
}
