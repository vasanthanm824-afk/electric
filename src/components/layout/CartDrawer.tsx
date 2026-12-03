'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useCart } from '@/hooks/useCart';
import { formatINR } from '@/lib/pricing';
import { useUiStore } from '@/stores/uiStore';
import { DemoPriceBadge } from '@/components/ui/Badge';
import { ProductVisual } from '@/components/ui/ProductPlaceholder';

export function CartDrawer() {
  const { isCartDrawerOpen, closeCartDrawer } = useUiStore();
  const { items, totalCount, subtotal, hasDemoItems, updateQuantity, removeItem } = useCart();

  useEffect(() => {
    if (!isCartDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCartDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartDrawerOpen, closeCartDrawer]);

  return (
    <AnimatePresence>
      {isCartDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping cart"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCartDrawer}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-white dark:bg-volt-surface border-l border-slate-200 dark:border-volt-border shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-volt-border px-5 py-4 bg-volt-navy text-white">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-volt-orange" />
                <h2 className="font-display text-lg font-bold">Your Cart ({totalCount})</h2>
              </div>
              <button
                type="button"
                onClick={closeCartDrawer}
                aria-label="Close cart drawer"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {hasDemoItems && (
              <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-volt-amber" />
                <span>
                  Your cart contains <strong>DEMO PRICE</strong> items with test pricing &amp; stock.
                </span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="h-12 w-12 text-slate-300 dark:text-slate-600 mb-3" />
                  <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Your cart is empty
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Explore our 20 electrical categories to add components.
                  </p>
                  <Link
                    href="/products"
                    onClick={closeCartDrawer}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-volt-orange px-5 py-2.5 text-sm font-semibold text-white hover:bg-volt-orange-hover transition"
                  >
                    Browse Catalog
                  </Link>
                </div>
              ) : (
                items.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex gap-3 rounded-xl border border-slate-200 dark:border-volt-border bg-slate-50/70 dark:bg-volt-card/60 p-3"
                  >
                    <Link
                      href={`/product/${product.slug}`}
                      onClick={closeCartDrawer}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-volt-border bg-white"
                    >
                      <ProductVisual
                        images={product.product_images}
                        categorySlug={product.category?.slug}
                        categoryName={product.category?.name}
                        sku={product.sku}
                        productName={product.name}
                      />
                    </Link>

                    <div className="flex flex-1 flex-col min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/product/${product.slug}`}
                          onClick={closeCartDrawer}
                          className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 hover:text-volt-orange"
                        >
                          {product.name}
                        </Link>
                        <button
                          type="button"
                          aria-label={`Remove ${product.name}`}
                          onClick={() => void removeItem(product.id)}
                          className="text-slate-400 hover:text-red-500 transition shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] text-slate-500">{product.sku}</span>
                        {product.brand && (
                          <span className="text-[11px] font-semibold text-volt-indigo dark:text-volt-blue">
                            {product.brand}
                          </span>
                        )}
                        {product.is_demo_data && <DemoPriceBadge />}
                      </div>

                      <div className="mt-auto pt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-volt-border bg-white dark:bg-volt-navy">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${product.name}`}
                            onClick={() => void updateQuantity(product, quantity - 1)}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-volt-orange"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold">{quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${product.name}`}
                            disabled={quantity >= Math.min(product.stock_qty, 100)}
                            onClick={() => void updateQuantity(product, quantity + 1)}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-volt-orange disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {formatINR((product.price ?? 0) * quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-slate-200 dark:border-volt-border p-5 space-y-3 bg-white dark:bg-volt-surface">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Subtotal</span>
                  <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {formatINR(subtotal)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/cart"
                    onClick={closeCartDrawer}
                    className="flex items-center justify-center rounded-xl border border-slate-300 dark:border-volt-border py-2.5 text-sm font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-volt-card transition"
                  >
                    View Cart
                  </Link>
                  <Link
                    href="/checkout"
                    onClick={closeCartDrawer}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-volt-orange py-2.5 text-sm font-semibold text-white hover:bg-volt-orange-hover transition shadow-orange-glow"
                  >
                    Checkout
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
