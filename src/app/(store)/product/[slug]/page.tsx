import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ProductDetailClient } from '@/components/store/ProductDetailClient';
import { getServerSessionContext } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import type {
  BusinessSettings,
  ProductWithDetails,
  ReviewWithAuthor,
  WholesaleResolvedPricing,
} from '@/types/store';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from('products')
    .select('name, seo_title, seo_description, short_description, brand')
    .eq('slug', slug)
    .eq('is_active', true)
    .eq('status', 'published')
    .maybeSingle();

  if (!data) return { title: 'Product Not Found' };

  return {
    title: data.seo_title || `${data.name}${data.brand ? ` — ${data.brand}` : ''}`,
    description:
      data.seo_description ||
      data.short_description ||
      `Buy ${data.name} at VOLT Electricals with GST billing and pan-India delivery.`,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const sessionCtx = await getServerSessionContext();

  const { data: prodData } = await supabase
    .from('products')
    .select(
      '*, category:categories(id, slug, name), product_images(id, product_id, url, storage_path, alt, sort_order, is_primary, deleted_at, created_at)',
    )
    .eq('slug', slug)
    .eq('is_active', true)
    .eq('status', 'published')
    .maybeSingle();

  if (!prodData) notFound();

  const product = {
    ...(prodData as unknown as ProductWithDetails),
    product_images: [
      ...((prodData as unknown as ProductWithDetails).product_images ?? []),
    ]
      .filter((img) => !img.deleted_at)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
  };

  // Resolve wholesale pricing strictly server-side ONLY for approved wholesale sessions
  let wholesalePricing: WholesaleResolvedPricing | null = null;
  if (sessionCtx.isApprovedWholesale && sessionCtx.user) {
    const { data: custPrice } = await supabase
      .from('wholesale_customer_prices')
      .select('negotiated_price, min_order_qty')
      .eq('user_id', sessionCtx.user.id)
      .eq('product_id', product.id)
      .maybeSingle();

    if (custPrice) {
      wholesalePricing = {
        unitPrice: Number(custPrice.negotiated_price),
        minOrderQty: custPrice.min_order_qty,
        tierName: 'Negotiated Contract',
      };
    } else if (sessionCtx.wholesaleApplication?.tier_id) {
      const { data: tierPrice } = await supabase
        .from('wholesale_prices')
        .select('unit_price, min_order_qty')
        .eq('product_id', product.id)
        .eq('tier_id', sessionCtx.wholesaleApplication.tier_id)
        .maybeSingle();

      if (tierPrice) {
        wholesalePricing = {
          unitPrice: Number(tierPrice.unit_price),
          minOrderQty: tierPrice.min_order_qty,
          tierName: sessionCtx.wholesaleTier?.name ?? 'Wholesale Tier',
        };
      } else if (product.price !== null && sessionCtx.wholesaleTier) {
        const discounted =
          Math.round(
            product.price * (1 - Number(sessionCtx.wholesaleTier.discount_percent) / 100) * 100,
          ) / 100;
        wholesalePricing = {
          unitPrice: discounted,
          minOrderQty: sessionCtx.wholesaleTier.default_moq,
          tierName: sessionCtx.wholesaleTier.name,
        };
      }
    }
  }

  const [relatedRes, reviewsRes, bizRes] = await Promise.all([
    supabase
      .from('products')
      .select(
        '*, category:categories(id, slug, name), product_images(id, product_id, url, storage_path, alt, sort_order, is_primary, deleted_at, created_at)',
      )
      .eq('category_id', product.category_id)
      .eq('is_active', true)
      .eq('status', 'published')
      .neq('id', product.id)
      .order('popularity', { ascending: false })
      .limit(4),
    supabase
      .from('reviews')
      .select('*, profile:profiles(full_name)')
      .eq('product_id', product.id)
      .order('created_at', { ascending: false }),
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
  ]);

  const relatedProducts = ((relatedRes.data ?? []) as unknown as ProductWithDetails[]).map(
    (item) => ({
      ...item,
      product_images: [...(item.product_images ?? [])]
        .filter((img) => !img.deleted_at)
        .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
    }),
  );

  return (
    <ProductDetailClient
      product={product}
      wholesalePricing={wholesalePricing}
      relatedProducts={relatedProducts}
      initialReviews={(reviewsRes.data ?? []) as unknown as ReviewWithAuthor[]}
      businessSettings={(bizRes.data as BusinessSettings | null) ?? null}
    />
  );
}
