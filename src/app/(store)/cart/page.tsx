'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { DemoPriceBadge } from '@/components/ui/Badge';
import { ProductVisual } from '@/components/ui/ProductPlaceholder';
import { useCart } from '@/hooks/useCart';
import { formatINR } from '@/lib/pricing';

export default function CartPage() {
  const { items, totalCount, subtotal, hasDemoItems, isLoading, updateQuantity, removeItem } =
    useCart();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-volt-navy">
            Shopping Cart ({totalCount})
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            All prices and stock quantities are verified against Supabase at checkout.
          </p>
        </div>
        <Link href="/products" className="text-xs font-bold text-volt-orange hover:underline">
          Continue Shopping →
        </Link>
      </div>

      {hasDemoItems && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Some items in your cart carry <strong>DEMO PRICE</strong> test pricing &amp; stock values until updated by an admin.
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading cart items...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-14 text-center shadow-card">
          <ShoppingBag className="mx-auto h-12 w-12 text-slate-300 mb-3" />
          <h2 className="font-display text-lg font-bold text-volt-navy">Your cart is empty</h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse our 20 electrical departments to add fans, lighting, wires, or switchgear.
          </p>
          <Link
            href="/products"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-volt-orange px-6 py-3 text-sm font-bold text-white hover:bg-volt-orange-hover transition"
          >
            Browse Products <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-3">
            {items.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card"
              >
                <Link
                  href={`/product/${product.slug}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <ProductVisual
                    images={product.product_images}
                    categorySlug={product.category?.slug}
                    categoryName={product.category?.name}
                    sku={product.sku}
                    productName={product.name}
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        href={`/product/${product.slug}`}
                        className="font-display text-base font-bold text-volt-navy hover:text-volt-orange"
                      >
                        {product.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono">{product.sku}</span>
                        {product.brand && <span className="font-semibold text-volt-indigo">{product.brand}</span>}
                        {product.is_demo_data && <DemoPriceBadge />}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void removeItem(product.id)}
                      aria-label={`Remove ${product.name}`}
                      className="text-slate-400 hover:text-red-500 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => void updateQuantity(product, quantity - 1)}
                        className="px-3 py-1.5 text-slate-600 hover:text-volt-orange"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-3 text-xs font-bold">{quantity}</span>
                      <button
                        type="button"
                        disabled={quantity >= Math.min(product.stock_qty, 100)}
                        onClick={() => void updateQuantity(product, quantity + 1)}
                        className="px-3 py-1.5 text-slate-600 hover:text-volt-orange disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <p className="font-display text-lg font-extrabold text-volt-navy">
                        {formatINR((product.price ?? 0) * quantity)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatINR(product.price)} × {quantity}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-28 rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
              <h2 className="font-display text-lg font-bold text-volt-navy">Order Summary</h2>
              <div className="space-y-2 border-t border-slate-100 pt-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Items ({totalCount})</span>
                  <span className="font-semibold text-volt-navy">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600 text-xs">
                  <span>GST &amp; Shipping</span>
                  <span>Calculated at checkout</span>
                </div>
              </div>
              <Link
                href="/checkout"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-volt-orange py-3 text-sm font-bold text-white hover:bg-volt-orange-hover transition shadow-orange-glow"
              >
                Proceed to Checkout <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/wholesale"
                className="block text-center text-xs font-semibold text-volt-navy hover:text-volt-orange"
              >
                Buying in bulk? Switch to Wholesale Portal →
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
