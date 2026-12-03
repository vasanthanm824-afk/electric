'use client';

import Link from 'next/link';
import { Eye, GitCompareArrows, Heart, ShoppingCart, Star } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useWishlist } from '@/hooks/useWishlist';
import {
  formatINR,
  getDiscountPercent,
  getStockStatus,
  isProductPurchasable,
} from '@/lib/pricing';
import { cn } from '@/lib/utils';
import { useCompareStore } from '@/stores/compareStore';
import { useUiStore } from '@/stores/uiStore';
import type { ProductWithDetails } from '@/types/store';
import { DemoPriceBadge } from '@/components/ui/Badge';
import { ProductVisual } from '@/components/ui/ProductPlaceholder';

interface ProductCardProps {
  product: ProductWithDetails;
  badgeLabel?: string;
  onQuickView?: (product: ProductWithDetails) => void;
}

export function ProductCard({ product, badgeLabel, onQuickView }: ProductCardProps) {
  const { addItem } = useCart();
  const { isWishlisted, toggle } = useWishlist();
  const { items: compareItems, toggleItem: toggleCompare } = useCompareStore();
  const pushToast = useUiStore((s) => s.pushToast);

  const discount = getDiscountPercent(product.mrp, product.price);
  const stockStatus = getStockStatus(product.stock_qty, product.low_stock_threshold);
  const purchasable = isProductPurchasable(product);
  const saved = isWishlisted(product.id);
  const compared = compareItems.some((i) => i.id === product.id);

  const handleCompare = () => {
    const res = toggleCompare(product);
    if (res.limitReached) {
      pushToast({
        title: 'Compare limit reached',
        description: 'You can compare up to 4 electrical products at once.',
        variant: 'warning',
      });
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-volt-navy/30 hover:shadow-card-hover">
      {/* Top Image Frame */}
      <div className="relative aspect-[4/3] overflow-hidden bg-white border-b border-slate-100">
        <Link
          href={`/product/${product.slug}`}
          className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-volt-orange"
        >
          <ProductVisual
            images={product.product_images}
            categorySlug={product.category?.slug}
            categoryName={product.category?.name}
            sku={product.sku}
            productName={product.name}
            className="transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </Link>

        {/* Top-Left Pill Badge */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap gap-1">
          {(badgeLabel || product.is_best_seller) && (
            <span className="rounded-md bg-volt-orange px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
              {badgeLabel || 'Bestseller'}
            </span>
          )}
          {!badgeLabel && !product.is_best_seller && product.is_new_arrival && (
            <span className="rounded-md bg-volt-navy px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
              New
            </span>
          )}
          {product.is_demo_data && (
            <DemoPriceBadge className="bg-amber-100 text-amber-900 border-amber-300 shadow-sm" />
          )}
        </div>

        {/* Top-Right Quick Actions */}
        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              title="Quick View"
              aria-label={`Quick view ${product.name}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-600 shadow-sm hover:border-volt-navy hover:text-volt-navy transition"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleCompare}
            title={compared ? 'Remove from compare' : 'Add to compare'}
            aria-label={`Compare ${product.name}`}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-lg border shadow-sm transition',
              compared
                ? 'border-volt-navy bg-volt-navy text-white'
                : 'border-slate-200 bg-white/95 text-slate-600 hover:border-volt-navy hover:text-volt-navy',
            )}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="truncate font-semibold text-volt-indigo">
            {product.brand || product.category?.name || 'Electrical'}
          </span>
          <span className="font-mono text-slate-400 shrink-0">{product.sku}</span>
        </div>

        <Link
          href={`/product/${product.slug}`}
          className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900 hover:text-volt-orange transition min-h-[2.5rem]"
        >
          {product.name}
        </Link>

        {/* Rating (only when genuine reviews exist) or Stock status */}
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
          {product.rating_count > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>{Number(product.rating_avg).toFixed(1)}</span>
              <span className="text-slate-400">({product.rating_count})</span>
            </span>
          ) : (
            <span className="text-[11px] text-slate-500 truncate">
              {product.unit ?? 'Standard unit'}
            </span>
          )}

          <span
            className={cn(
              'text-[11px] font-semibold shrink-0',
              stockStatus === 'out_of_stock' && 'text-red-600',
              stockStatus === 'low_stock' && 'text-amber-600',
              stockStatus === 'in_stock' && 'text-emerald-600',
            )}
          >
            {stockStatus === 'out_of_stock'
              ? 'Out of stock'
              : stockStatus === 'low_stock'
                ? `Only ${product.stock_qty} left`
                : 'In stock'}
          </span>
        </div>

        {/* Price Row */}
        <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5">
          {product.price === null ? (
            <span className="text-sm font-bold text-amber-700">Price on request</span>
          ) : (
            <>
              <span className="font-display text-lg font-extrabold text-volt-navy">
                {formatINR(product.price)}
              </span>
              {discount !== null && product.mrp !== null && (
                <>
                  <span className="text-xs text-slate-400 line-through">
                    {formatINR(product.mrp)}
                  </span>
                  <span className="text-xs font-bold text-emerald-600">{discount}% OFF</span>
                </>
              )}
            </>
          )}
        </div>

        {/* Action Row: Orange Add to Cart + Heart Wishlist */}
        <div className="mt-auto pt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={!purchasable}
            onClick={() => void addItem(product, 1)}
            aria-label={`Add ${product.name} to cart`}
            className={cn(
              'flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-semibold transition',
              purchasable
                ? 'bg-volt-orange text-white hover:bg-volt-orange-hover shadow-sm'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed',
            )}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>{purchasable ? 'Add to Cart' : product.price === null ? 'Request Quote' : 'Out of Stock'}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggle(product)}
            aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition',
              saved
                ? 'border-rose-300 bg-rose-50 text-rose-500'
                : 'border-slate-200 bg-white text-slate-500 hover:border-rose-300 hover:text-rose-500',
            )}
          >
            <Heart className={cn('h-4 w-4', saved && 'fill-current')} />
          </button>
        </div>
      </div>
    </article>
  );
}
