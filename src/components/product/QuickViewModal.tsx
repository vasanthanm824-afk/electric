'use client';

import Link from 'next/link';
import { ExternalLink, Heart, ShoppingCart, X } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useWishlist } from '@/hooks/useWishlist';
import { formatINR, getDiscountPercent, getStockLabel, isProductPurchasable } from '@/lib/pricing';
import type { ProductWithDetails } from '@/types/store';
import { DemoPriceBadge } from '@/components/ui/Badge';
import { ProductVisual } from '@/components/ui/ProductPlaceholder';

interface QuickViewModalProps {
  product: ProductWithDetails | null;
  onClose: () => void;
}

export function QuickViewModal({ product, onClose }: QuickViewModalProps) {
  const { addItem } = useCart();
  const { isWishlisted, toggle } = useWishlist();

  if (!product) return null;

  const discount = getDiscountPercent(product.mrp, product.price);
  const purchasable = isProductPurchasable(product);
  const saved = isWishlisted(product.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.name}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-3 top-3 z-10 rounded-full border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid sm:grid-cols-2">
          <div className="aspect-square bg-slate-50 border-b sm:border-b-0 sm:border-r border-slate-100">
            <ProductVisual
              images={product.product_images}
              categorySlug={product.category?.slug}
              categoryName={product.category?.name}
              sku={product.sku}
              productName={product.name}
            />
          </div>

          <div className="flex flex-col p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-volt-indigo">
                {product.category?.name || 'Electrical'}
              </span>
              <span className="font-mono text-slate-400">{product.sku}</span>
              {product.is_demo_data && <DemoPriceBadge />}
            </div>

            <h3 className="mt-2 font-display text-xl font-bold text-volt-navy">{product.name}</h3>
            {product.brand && (
              <p className="mt-1 text-xs font-medium text-slate-600">Brand: {product.brand}</p>
            )}

            <div className="mt-4 flex flex-wrap items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold text-volt-navy">
                {formatINR(product.price)}
              </span>
              {discount !== null && product.mrp !== null && (
                <>
                  <span className="text-sm text-slate-400 line-through">{formatINR(product.mrp)}</span>
                  <span className="text-xs font-bold text-emerald-600">{discount}% OFF</span>
                </>
              )}
            </div>

            <p className="mt-2 text-xs font-semibold text-slate-600">
              {getStockLabel(product.stock_qty, product.low_stock_threshold)}
            </p>

            <p className="mt-3 text-sm text-slate-600 line-clamp-3">
              {product.short_description ||
                product.description ||
                'Specification details available on full product page.'}
            </p>

            <div className="mt-auto pt-5 space-y-2.5">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!purchasable}
                  onClick={async () => {
                    await addItem(product, 1);
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-volt-orange py-2.5 text-sm font-semibold text-white hover:bg-volt-orange-hover disabled:opacity-40 transition"
                >
                  <ShoppingCart className="h-4 w-4" />
                  {purchasable ? 'Add to Cart' : 'Unavailable'}
                </button>
                <button
                  type="button"
                  onClick={() => void toggle(product)}
                  aria-label="Toggle wishlist"
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                    saved ? 'border-rose-300 bg-rose-50 text-rose-500' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                </button>
              </div>

              <Link
                href={`/product/${product.slug}`}
                onClick={onClose}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-volt-navy hover:bg-slate-50 transition"
              >
                View Full Product Details <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
