'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Flame,
  LayoutGrid,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Zap,
} from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { QuickViewModal } from '@/components/product/QuickViewModal';
import type { CategoryWithCount } from '@/services/catalogService';
import type {
  BrandWithCount,
  BusinessSettings,
  HeroBannerConfig,
  ProductWithDetails,
  PromoOfferConfig,
} from '@/types/store';

interface HomeStorefrontProps {
  categories: CategoryWithCount[];
  categoryThumbnails: Record<string, string>;
  heroShowcaseImages: Array<{ label: string; url: string; href: string }>;
  bestSellers: ProductWithDetails[];
  featuredProducts: ProductWithDetails[];
  brands: BrandWithCount[];
  heroBanners: HeroBannerConfig[];
  promoOffers: PromoOfferConfig[];
  businessSettings: BusinessSettings | null;
}

const HIGHLIGHT_CATEGORY_SLUGS = [
  'fans-ventilation',
  'lighting',
  'wires-cables',
  'switches-sockets',
  'mcb-rccb-distribution',
  'distribution-panel-accessories',
];

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  'fans-ventilation': 'Fans',
  lighting: 'Lights',
  'wires-cables': 'Wires & Cables',
  'switches-sockets': 'Switches',
  'mcb-rccb-distribution': 'MCB & Protection',
  'distribution-panel-accessories': 'Distribution Boards',
};

const DEFAULT_PROMOS: PromoOfferConfig[] = [
  {
    title: 'Big Savings on Electrical Essentials',
    subtitle: 'Switches, wires & modular protection at competitive retail pricing.',
    ctaLabel: 'Shop Deals',
    ctaHref: '/products?deals=true',
    theme: 'blue',
  },
  {
    title: 'Special Offers on Selected Products',
    subtitle: 'Explore active price drops across lighting, fans, and switchgear.',
    badge: 'Live Deals',
    ctaLabel: 'Shop Now',
    ctaHref: '/products?sort=discount',
    theme: 'amber',
  },
  {
    title: 'Business Orders? Get Exclusive B2B Pricing',
    subtitle: 'Contractors, dealers & panel builders unlock wholesale tiers and GST quotes.',
    ctaLabel: 'Register Now',
    ctaHref: '/wholesale',
    theme: 'navy',
  },
];

export function HomeStorefront({
  categories,
  categoryThumbnails,
  heroShowcaseImages,
  bestSellers,
  featuredProducts,
  brands,
  heroBanners,
  promoOffers,
  businessSettings,
}: HomeStorefrontProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductWithDetails | null>(null);

  const slides: HeroBannerConfig[] =
    heroBanners.length > 0
      ? heroBanners
      : [
          {
            title: 'Power Your World with VOLT',
            subtitle: 'Premium Electrical Products at Best Prices',
            ctaLabel: 'Shop Now',
            ctaHref: '/products',
            imageUrl: null,
          },
        ];

  const currentHero = slides[activeSlide % slides.length];
  const promos = promoOffers.length > 0 ? promoOffers : DEFAULT_PROMOS;

  const topSixCategories = HIGHLIGHT_CATEGORY_SLUGS.map((slug) =>
    categories.find((c) => c.slug === slug),
  ).filter((c): c is CategoryWithCount => Boolean(c));

  const displayCategories =
    topSixCategories.length >= 6 ? topSixCategories : categories.slice(0, 6);

  const displayBrands = brands.slice(0, 8);

  const whatsappRaw =
    businessSettings?.whatsapp && !businessSettings.whatsapp.startsWith('[ADD ')
      ? businessSettings.whatsapp.replace(/[^0-9]/g, '')
      : '';

  return (
    <div className="space-y-10 pb-6">
      {/* 1. HERO BANNER (Midnight Navy Studio Showcase) */}
      <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl bg-volt-hero text-white shadow-xl border border-volt-border/60">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-volt-grid bg-[length:36px_36px] opacity-30"
          />

          <div className="relative z-10 grid items-center gap-8 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-12 lg:py-14">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur-sm">
                <Zap className="h-3.5 w-3.5 text-volt-orange fill-current" />
                <span>Verified Brands • Pan-India GST Billing</span>
              </div>

              <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-5xl leading-[1.1]">
                {currentHero.title.includes('VOLT') ? (
                  <>
                    {currentHero.title.replace('VOLT', '')}
                    <span className="text-volt-orange">VOLT</span>
                  </>
                ) : (
                  currentHero.title
                )}
              </h1>

              <p className="max-w-lg text-base text-slate-200 sm:text-lg">
                {currentHero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={currentHero.ctaHref || '/products'}
                  className="inline-flex items-center gap-2 rounded-xl bg-volt-orange px-6 py-3 text-sm font-bold text-white hover:bg-volt-orange-hover transition shadow-orange-glow"
                >
                  <span>{currentHero.ctaLabel || 'Shop Now'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/wholesale"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition backdrop-blur-sm"
                >
                  <Building2 className="h-4 w-4 text-volt-orange" />
                  <span>Wholesale B2B</span>
                </Link>
              </div>

              {/* Hero Carousel Dots */}
              <div className="flex items-center gap-2 pt-2">
                {(slides.length > 1 ? slides : [0, 1, 2]).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Hero slide ${idx + 1}`}
                    onClick={() => setActiveSlide(idx % slides.length)}
                    className={`h-2.5 rounded-full transition-all ${
                      idx === activeSlide
                        ? 'w-7 bg-volt-orange'
                        : 'w-2.5 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Right Hardware Collage from real product images */}
            <div className="lg:col-span-6">
              {currentHero.imageUrl ? (
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-2 backdrop-blur-sm">
                  <img
                    src={currentHero.imageUrl}
                    alt={currentHero.title}
                    className="h-64 sm:h-72 w-full rounded-xl object-cover"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {heroShowcaseImages.slice(0, 6).map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="group flex flex-col items-center rounded-xl border border-white/15 bg-white/95 p-3 text-center shadow-lg transition hover:-translate-y-0.5 hover:border-volt-orange"
                    >
                      <div className="h-20 w-full flex items-center justify-center overflow-hidden">
                        <img
                          src={item.url}
                          alt={item.label}
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <span className="mt-2 text-[11px] font-bold text-volt-navy line-clamp-1">
                        {item.label}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. CATEGORY CARDS STRIP (6 Top Categories + More Categories) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {displayCategories.map((cat) => {
            const thumb = cat.image_url || categoryThumbnails[cat.slug];
            return (
              <Link
                key={cat.id}
                href={`/products?category=${encodeURIComponent(cat.slug)}`}
                className="group flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3.5 text-center shadow-card transition hover:-translate-y-0.5 hover:border-volt-orange hover:shadow-card-hover"
              >
                <div className="flex h-20 w-full items-center justify-center rounded-lg bg-slate-50 p-2 overflow-hidden">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={cat.name}
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <Zap className="h-8 w-8 text-volt-navy" />
                  )}
                </div>
                <p className="mt-2.5 text-xs font-bold text-volt-navy group-hover:text-volt-orange line-clamp-1">
                  {SHORT_CATEGORY_LABELS[cat.slug] ?? cat.name}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  {cat.productCount} Products
                </p>
              </Link>
            );
          })}

          {/* More Categories Explore Card */}
          <button
            type="button"
            onClick={() => setShowAllCategories(!showAllCategories)}
            className="group flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-3.5 text-center shadow-card transition hover:-translate-y-0.5 hover:border-volt-orange hover:shadow-card-hover"
          >
            <div className="flex h-20 w-full items-center justify-center rounded-lg bg-slate-50">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-volt-navy/10 text-volt-navy group-hover:bg-volt-orange group-hover:text-white transition">
                <LayoutGrid className="h-6 w-6" />
              </div>
            </div>
            <p className="mt-2.5 text-xs font-bold text-volt-navy group-hover:text-volt-orange">
              More Categories
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-volt-orange">
              {showAllCategories ? 'Hide ↑' : `Explore ${categories.length} →`}
            </p>
          </button>
        </div>

        {/* Expandable Full 20-Category Directory */}
        {showAllCategories && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-volt-navy">
                All {categories.length} Electrical Categories
              </h3>
              <Link href="/products" className="text-xs font-semibold text-volt-orange hover:underline">
                Browse Full Catalog →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/products?category=${encodeURIComponent(cat.slug)}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-xs font-semibold text-slate-800 hover:border-volt-orange hover:bg-white hover:text-volt-orange transition"
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                    {cat.productCount}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. THREE PROMOTIONAL BANNERS ROW */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          {promos.slice(0, 3).map((promo, index) => {
            const bgClass =
              index === 0
                ? 'bg-gradient-to-br from-[#0E2457] via-[#173B8A] to-[#0B1B42]'
                : index === 1
                  ? 'bg-gradient-to-br from-[#121C2D] via-[#27272A] to-[#422B0D]'
                  : 'bg-gradient-to-br from-[#0B1736] via-[#13295E] to-[#1E3A8A]';

            return (
              <div
                key={promo.title}
                className={`relative overflow-hidden rounded-2xl ${bgClass} p-6 text-white shadow-card flex flex-col justify-between min-h-[175px]`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -bottom-10 h-36 w-36 rounded-full bg-volt-orange/20 blur-2xl"
                />
                <div className="relative z-10 space-y-2">
                  {promo.badge && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-volt-orange/20 border border-volt-orange/40 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                      <Tag className="h-3 w-3" />
                      {promo.badge}
                    </span>
                  )}
                  <h3 className="font-display text-xl font-extrabold leading-snug">
                    {promo.title}
                  </h3>
                  <p className="text-xs text-slate-200 max-w-xs">{promo.subtitle}</p>
                </div>

                <div className="relative z-10 pt-4">
                  <Link
                    href={promo.ctaHref}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-volt-orange px-4 py-2 text-xs font-bold text-white hover:bg-volt-orange-hover transition shadow-sm"
                  >
                    <span>{promo.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. BEST SELLERS SECTION (5-Column Grid matching reference image) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Flame className="h-6 w-6 text-volt-orange fill-volt-orange/20" />
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-volt-navy">
              Best Sellers
            </h2>
          </div>
          <Link
            href="/products?sort=popularity"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-volt-orange hover:underline"
          >
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {bestSellers.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              badgeLabel="Bestseller"
              onQuickView={setQuickViewProduct}
            />
          ))}
        </div>
      </section>

      {/* 5. TOP BRANDS SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 text-volt-orange fill-volt-orange" />
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-volt-navy">
              Top Brands
            </h2>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-volt-orange hover:underline"
          >
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {displayBrands.map((brand) => (
            <Link
              key={brand.name}
              href={`/products?brands=${encodeURIComponent(brand.name)}`}
              className="group flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-4 text-center shadow-card transition hover:-translate-y-0.5 hover:border-volt-orange hover:shadow-card-hover"
            >
              {brand.logo_url ? (
                <img
                  src={brand.logo_url}
                  alt={brand.name}
                  className="h-8 w-auto object-contain"
                />
              ) : (
                <span className="font-display text-sm font-extrabold tracking-tight text-volt-navy group-hover:text-volt-orange transition">
                  {brand.name}
                </span>
              )}
              <span className="mt-1 text-[10px] font-medium text-slate-400">
                {brand.count} items
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. FEATURED ELECTRICAL GEAR (Additional Showcase from DB) */}
      {featuredProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-volt-indigo" />
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-volt-navy">
                Featured Electrical Hardware
              </h2>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-volt-orange hover:underline"
            >
              Explore All 200+ <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* 7. WHATSAPP & B2B CONCIERGE BANNER */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-volt-navy">
                Need Bulk Quotes, Panel Schedules, or Technical Sizing?
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Submit a wholesale Request for Quotation (RFQ) or upload your SKU list in CSV/Excel for trade pricing.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/wholesale"
              className="rounded-xl bg-volt-navy px-4 py-2.5 text-xs font-bold text-white hover:bg-volt-surface transition"
            >
              Request B2B Quote
            </Link>
            {whatsappRaw ? (
              <a
                href={`https://wa.me/${whatsappRaw}?text=${encodeURIComponent('Hello VOLT team, I need assistance with electrical product selection.')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Enquiry
              </a>
            ) : (
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-volt-navy hover:bg-slate-50 transition"
              >
                <MessageCircle className="h-4 w-4 text-volt-orange" />
                Contact Team
              </Link>
            )}
          </div>
        </div>
      </section>

      <QuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </div>
  );
}
