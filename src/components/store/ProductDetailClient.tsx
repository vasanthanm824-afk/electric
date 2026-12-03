'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  ChevronRight,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { ProductModelViewer } from '@/components/3d/ProductModelViewer';
import { ProductCard } from '@/components/product/ProductCard';
import { DemoPriceBadge } from '@/components/ui/Badge';
import { ProductVisual } from '@/components/ui/ProductPlaceholder';
import { useAuth } from '@/features/auth/useAuth';
import { useCart } from '@/hooks/useCart';
import { useWishlist } from '@/hooks/useWishlist';
import {
  clampQuantity,
  formatINR,
  getDiscountPercent,
  getStockLabel,
  getStockStatus,
  isProductPurchasable,
} from '@/lib/pricing';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type {
  BusinessSettings,
  ProductWithDetails,
  ReviewWithAuthor,
  WholesaleResolvedPricing,
} from '@/types/store';

interface ProductDetailClientProps {
  product: ProductWithDetails;
  wholesalePricing: WholesaleResolvedPricing | null;
  relatedProducts: ProductWithDetails[];
  initialReviews: ReviewWithAuthor[];
  businessSettings: BusinessSettings | null;
}

export function ProductDetailClient({
  product,
  wholesalePricing,
  relatedProducts,
  initialReviews,
  businessSettings,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { addItem } = useCart();
  const { isWishlisted, toggle } = useWishlist();
  const pushToast = useUiStore((s) => s.pushToast);

  const images = (product.product_images ?? []).filter((img) => !img.deleted_at);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<ReviewWithAuthor[]>(initialReviews);

  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revBody, setRevBody] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const purchasable = isProductPurchasable(product);
  const discount = getDiscountPercent(product.mrp, product.price);
  const stockStatus = getStockStatus(product.stock_qty, product.low_stock_threshold);
  const saved = isWishlisted(product.id);
  const maxQty = Math.max(1, Math.min(product.stock_qty, 100));

  const specsEntries =
    product.specifications &&
    typeof product.specifications === 'object' &&
    !Array.isArray(product.specifications)
      ? Object.entries(product.specifications).filter(
          ([, v]) => v !== null && v !== undefined && String(v).trim() !== '',
        )
      : [];

  const whatsappNumber =
    businessSettings?.whatsapp && !businessSettings.whatsapp.startsWith('[ADD ')
      ? businessSettings.whatsapp.replace(/[^0-9]/g, '')
      : '';

  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hello VOLT team, I have an enquiry about ${product.name} (SKU: ${product.sku}).`,
      )}`
    : null;

  const handleBuyNow = async () => {
    await addItem(product, qty);
    router.push('/checkout');
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/product/${product.slug}`)}`);
      return;
    }
    setSubmittingReview(true);
    try {
      const { data, error } = await supabase
        .from('reviews')
        .upsert(
          {
            product_id: product.id,
            user_id: user.id,
            rating: revRating,
            title: revTitle.trim() || null,
            body: revBody.trim() || null,
          },
          { onConflict: 'product_id,user_id' },
        )
        .select('*, profile:profiles(full_name)')
        .single();

      if (error) throw error;
      const typed = data as unknown as ReviewWithAuthor;
      setReviews((prev) => [typed, ...prev.filter((r) => r.user_id !== user.id)]);
      setRevTitle('');
      setRevBody('');
      pushToast({ title: 'Review submitted', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Review failed',
        description: err instanceof Error ? err.message : 'Unable to save review',
        variant: 'error',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-volt-orange">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/products" className="hover:text-volt-orange">Catalog</Link>
        {product.category && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              href={`/products?category=${encodeURIComponent(product.category.slug)}`}
              className="hover:text-volt-orange"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-volt-navy truncate max-w-[260px]">{product.name}</span>
      </nav>

      {/* Main Product Section */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Photo Gallery + 3D/AR */}
        <div className="lg:col-span-6 space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <div className="aspect-square flex items-center justify-center p-4 bg-white">
              {images[selectedImageIdx] ? (
                <img
                  src={images[selectedImageIdx].url}
                  alt={images[selectedImageIdx].alt ?? product.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <ProductVisual
                  images={images}
                  categorySlug={product.category?.slug}
                  categoryName={product.category?.name}
                  sku={product.sku}
                  productName={product.name}
                />
              )}
            </div>
          </div>

          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-white p-1 transition ${
                    idx === selectedImageIdx
                      ? 'border-volt-orange ring-2 ring-volt-orange/30'
                      : 'border-slate-200 hover:border-volt-navy'
                  }`}
                >
                  <img src={img.url} alt={img.alt ?? product.name} className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
          )}

          {(product.model_3d_url || product.model_usdz_url) && (
            <ProductModelViewer
              glbUrl={product.model_3d_url}
              usdzUrl={product.model_usdz_url}
              arEnabled={product.ar_enabled}
              placement={product.ar_placement}
              productName={product.name}
            />
          )}
        </div>

        {/* Right: Pricing, Stock, Purchase Actions */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {product.category && (
                <Link
                  href={`/products?category=${encodeURIComponent(product.category.slug)}`}
                  className="rounded-full bg-volt-navy/10 px-3 py-1 font-semibold text-volt-navy hover:bg-volt-navy hover:text-white transition"
                >
                  {product.category.name}
                </Link>
              )}
              <span className="font-mono text-slate-500">SKU: {product.sku}</span>
              {product.is_demo_data && <DemoPriceBadge />}
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-volt-navy leading-tight">
                {product.name}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>
                  Brand:{' '}
                  <strong className="text-volt-navy">
                    {product.brand || 'Not specified'}
                  </strong>
                </span>
                {product.model_number && (
                  <span>
                    Model: <strong className="font-mono">{product.model_number}</strong>
                  </span>
                )}
                {product.rating_count > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {Number(product.rating_avg).toFixed(1)} ({product.rating_count} reviews)
                  </span>
                )}
              </div>
            </div>

            {/* Pricing Block */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
              {product.price === null ? (
                <p className="font-display text-xl font-bold text-amber-700">Price on request</p>
              ) : (
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-display text-3xl font-extrabold text-volt-navy">
                    {formatINR(product.price)}
                  </span>
                  {discount !== null && product.mrp !== null && (
                    <>
                      <span className="text-sm text-slate-400 line-through">
                        MRP {formatINR(product.mrp)}
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        Save {discount}%
                      </span>
                    </>
                  )}
                </div>
              )}
              <p className="text-[11px] text-slate-500">
                GST ({product.gst_rate ?? 18}%) calculated at checkout • Unit: {product.unit || 'Standard'}
                {product.hsn_code ? ` • HSN: ${product.hsn_code}` : ''}
              </p>

              {/* Approved Wholesale Pricing Box (ONLY rendered when server confirms approved session) */}
              {wholesalePricing && (
                <div className="mt-3 rounded-xl border border-volt-orange/40 bg-orange-50/70 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-volt-navy">
                      <Building2 className="h-4 w-4 text-volt-orange" />
                      Approved B2B Price ({wholesalePricing.tierName})
                    </span>
                    <span className="font-display text-base font-extrabold text-volt-orange">
                      {formatINR(wholesalePricing.unitPrice)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Minimum Order Quantity: {wholesalePricing.minOrderQty} units
                  </p>
                </div>
              )}
            </div>

            {/* Stock & Quantity */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <CheckCircle2
                  className={`h-4 w-4 ${
                    stockStatus === 'out_of_stock'
                      ? 'text-red-500'
                      : stockStatus === 'low_stock'
                        ? 'text-amber-500'
                        : 'text-emerald-600'
                  }`}
                />
                <span>{getStockLabel(product.stock_qty, product.low_stock_threshold)}</span>
              </div>

              {purchasable && (
                <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => clampQuantity(q - 1, maxQty))}
                    className="px-3 py-2 text-slate-600 hover:text-volt-orange"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="px-4 text-sm font-bold text-volt-navy">{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => clampQuantity(q + 1, maxQty))}
                    className="px-3 py-2 text-slate-600 hover:text-volt-orange"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* CTA Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!purchasable}
                onClick={() => void addItem(product, qty)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-volt-orange py-3 px-5 text-sm font-bold text-white hover:bg-volt-orange-hover disabled:opacity-40 transition shadow-orange-glow"
              >
                <ShoppingCart className="h-4 w-4" />
                {purchasable ? 'Add to Cart' : product.price === null ? 'Request Quote' : 'Out of Stock'}
              </button>

              <button
                type="button"
                disabled={!purchasable}
                onClick={() => void handleBuyNow()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-volt-navy py-3 px-5 text-sm font-bold text-white hover:bg-volt-surface disabled:opacity-40 transition"
              >
                <Zap className="h-4 w-4 text-volt-orange fill-current" />
                Buy Now
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void toggle(product)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  saved
                    ? 'border-rose-300 bg-rose-50 text-rose-600'
                    : 'border-slate-200 text-slate-700 hover:border-rose-300'
                }`}
              >
                <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                {saved ? 'Saved in Wishlist' : 'Add to Wishlist'}
              </button>

              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Enquiry
                </a>
              ) : (
                <Link
                  href={`/wholesale?sku=${encodeURIComponent(product.sku)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-volt-navy hover:bg-slate-50 transition"
                >
                  <Building2 className="h-4 w-4 text-volt-orange" />
                  Request Bulk Quote
                </Link>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-volt-orange" />
                <span>Pan-India Dispatch</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-volt-navy" />
                <span>Genuine Brand Warranty</span>
              </div>
            </div>
          </div>

          {/* Description & Specifications */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="font-display text-lg font-bold text-volt-navy">Product Specifications</h2>
            {product.description && (
              <p className="text-sm leading-relaxed text-slate-600 whitespace-pre-line">
                {product.description}
              </p>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs border-t border-slate-100 pt-4">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <dt className="text-slate-500">SKU</dt>
                <dd className="font-mono font-semibold text-volt-navy">{product.sku}</dd>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <dt className="text-slate-500">Brand</dt>
                <dd className="font-semibold text-volt-navy">{product.brand || 'Not specified'}</dd>
              </div>
              {product.unit && (
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Unit</dt>
                  <dd className="font-semibold text-volt-navy">{product.unit}</dd>
                </div>
              )}
              {product.hsn_code && (
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-500">HSN Code</dt>
                  <dd className="font-mono font-semibold text-volt-navy">{product.hsn_code}</dd>
                </div>
              )}
              {product.dimensions && (
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Dimensions</dt>
                  <dd className="font-semibold text-volt-navy">{product.dimensions}</dd>
                </div>
              )}
              {product.warranty_info && (
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Warranty</dt>
                  <dd className="font-semibold text-volt-navy">{product.warranty_info}</dd>
                </div>
              )}
              {specsEntries.map(([k, v]) => (
                <div key={k} className="flex justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-semibold text-volt-navy">{String(v)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Customer Reviews (Only genuine DB reviews) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-volt-navy">Customer Reviews</h2>
            <p className="text-xs text-slate-500">
              {reviews.length === 0
                ? 'No verified customer reviews yet. Be the first to share your experience.'
                : `${reviews.length} customer review${reviews.length > 1 ? 's' : ''}`}
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(rev.created_at).toLocaleDateString('en-IN')}
                  </span>
                </div>
                {rev.title && (
                  <p className="mt-1.5 text-sm font-bold text-volt-navy">{rev.title}</p>
                )}
                {rev.body && <p className="mt-1 text-xs text-slate-600">{rev.body}</p>}
                <p className="mt-2 text-[11px] font-semibold text-slate-500">
                  — {rev.profile?.full_name || 'Verified Customer'}
                </p>
              </div>
            ))}
          </div>

          <form onSubmit={handleReviewSubmit} className="lg:col-span-5 rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
            <h3 className="font-display text-sm font-bold text-volt-navy">Write a Review</h3>
            <div>
              <label className="volt-label">Rating</label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRevRating(star)}
                    className="p-1"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= revRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="volt-label">Title</label>
              <input
                type="text"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Summary of product performance"
                className="volt-input"
              />
            </div>
            <div>
              <label className="volt-label">Review</label>
              <textarea
                rows={3}
                value={revBody}
                onChange={(e) => setRevBody(e.target.value)}
                placeholder="Share build quality, installation experience, etc."
                className="volt-input"
              />
            </div>
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full rounded-xl bg-volt-navy py-2.5 text-xs font-bold text-white hover:bg-volt-surface transition"
            >
              {user ? (submittingReview ? 'Submitting...' : 'Submit Review') : 'Sign in to Review'}
            </button>
          </form>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-volt-navy">Related Electrical Products</h2>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
