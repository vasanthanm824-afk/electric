import { HomeStorefront } from '@/components/store/HomeStorefront';
import { createClient } from '@/lib/supabase/server';
import type {
  Brand,
  BrandWithCount,
  BusinessSettings,
  Category,
  HeroBannerConfig,
  HomepageContentRow,
  ProductWithDetails,
  PromoOfferConfig,
} from '@/types/store';

export const dynamic = 'force-dynamic';

const SHOWCASE_SLUGS = [
  'fans-ventilation',
  'lighting',
  'wires-cables',
  'switches-sockets',
  'mcb-rccb-distribution',
  'distribution-panel-accessories',
];

const SHOWCASE_NAMES: Record<string, string> = {
  'fans-ventilation': 'Ceiling & Exhaust Fans',
  lighting: 'LED Lighting',
  'wires-cables': 'Copper Wires & Cables',
  'switches-sockets': 'Modular Switches',
  'mcb-rccb-distribution': 'MCB & Protection',
  'distribution-panel-accessories': 'Distribution Panels',
};

export default async function HomePage() {
  const supabase = await createClient();

  const [catsRes, productsRes, brandsRes, hpRes, bizRes] = await Promise.all([
    supabase
      .from('categories')
      .select('*, products(count)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('products')
      .select(
        '*, category:categories(id, slug, name), product_images(id, product_id, url, storage_path, alt, sort_order, is_primary, deleted_at, created_at)',
      )
      .eq('is_active', true)
      .eq('status', 'published')
      .order('is_best_seller', { ascending: false })
      .order('popularity', { ascending: false })
      .order('sku', { ascending: true })
      .limit(200),
    supabase.from('brands').select('*').eq('is_active', true),
    supabase.from('homepage_content').select('*').eq('id', 1).maybeSingle(),
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
  ]);

  const categories = (catsRes.data ?? []).map((row) => {
    const { products, ...cat } = row as Category & { products?: Array<{ count: number }> };
    return {
      ...cat,
      productCount: products?.[0]?.count ?? 0,
    };
  });

  const allProducts = ((productsRes.data ?? []) as unknown as ProductWithDetails[]).map((item) => ({
    ...item,
    product_images: [...(item.product_images ?? [])]
      .filter((img) => !img.deleted_at)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
  }));

  // Build category thumbnails & hero showcase using real product photos in DB
  const categoryThumbnails: Record<string, string> = {};
  for (const prod of allProducts) {
    const slug = prod.category?.slug;
    const imgUrl = prod.product_images[0]?.url;
    if (slug && imgUrl && !categoryThumbnails[slug]) {
      categoryThumbnails[slug] = imgUrl;
    }
  }

  const heroShowcaseImages = SHOWCASE_SLUGS.map((slug) => ({
    label: SHOWCASE_NAMES[slug] ?? slug,
    url: categoryThumbnails[slug] ?? '/product-photos/ELEC-0001.jpg',
    href: `/products?category=${encodeURIComponent(slug)}`,
  }));

  // Best Sellers: prefer admin-flagged `is_best_seller`, otherwise pick top in-stock discounted items across key categories
  const flaggedBestSellers = allProducts.filter((p) => p.is_best_seller);
  let bestSellers: ProductWithDetails[] = [];
  if (flaggedBestSellers.length >= 5) {
    bestSellers = flaggedBestSellers.slice(0, 5);
  } else {
    const pickedIds = new Set(flaggedBestSellers.map((p) => p.id));
    const categoryPicks: ProductWithDetails[] = [];
    for (const slug of SHOWCASE_SLUGS) {
      const match = allProducts.find(
        (p) =>
          !pickedIds.has(p.id) &&
          p.category?.slug === slug &&
          p.stock_qty > 0 &&
          p.product_images.length > 0,
      );
      if (match) {
        pickedIds.add(match.id);
        categoryPicks.push(match);
      }
    }
    bestSellers = [...flaggedBestSellers, ...categoryPicks].slice(0, 5);
  }

  // Featured row: distinct products from bestSellers
  const bestIds = new Set(bestSellers.map((p) => p.id));
  const flaggedFeatured = allProducts.filter((p) => p.is_featured && !bestIds.has(p.id));
  const fallbackFeatured = allProducts.filter(
    (p) => !bestIds.has(p.id) && p.stock_qty > 0 && p.mrp && p.price && p.mrp > p.price,
  );
  const featuredProducts = [...flaggedFeatured, ...fallbackFeatured].slice(0, 5);

  // Brands with counts
  const brandMeta = new Map<string, Brand>();
  for (const b of (brandsRes.data ?? []) as Brand[]) {
    brandMeta.set(b.name.toLowerCase(), b);
  }
  const brandCounts = new Map<string, number>();
  for (const p of allProducts) {
    if (p.brand?.trim()) {
      const b = p.brand.trim();
      brandCounts.set(b, (brandCounts.get(b) ?? 0) + 1);
    }
  }
  const brands: BrandWithCount[] = Array.from(brandCounts.entries())
    .map(([name, count]) => {
      const meta = brandMeta.get(name.toLowerCase());
      return {
        name,
        count,
        slug: meta?.slug,
        logo_url: meta?.logo_url ?? null,
        is_featured: meta?.is_featured ?? false,
      };
    })
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || b.count - a.count);

  const hp = (hpRes.data as HomepageContentRow | null) ?? null;
  const heroBanners = Array.isArray(hp?.hero_banners)
    ? (hp.hero_banners as unknown as HeroBannerConfig[])
    : [];
  const promoOffers = Array.isArray(hp?.promo_offers)
    ? (hp.promo_offers as unknown as PromoOfferConfig[])
    : [];

  return (
    <HomeStorefront
      categories={categories}
      categoryThumbnails={categoryThumbnails}
      heroShowcaseImages={heroShowcaseImages}
      bestSellers={bestSellers}
      featuredProducts={featuredProducts}
      brands={brands}
      heroBanners={heroBanners}
      promoOffers={promoOffers}
      businessSettings={(bizRes.data as BusinessSettings | null) ?? null}
    />
  );
}
