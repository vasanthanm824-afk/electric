import { supabase } from '@/lib/supabase';
import type {
  Brand,
  BrandWithCount,
  BusinessSettings,
  Category,
  HomepageContentRow,
  ProductFilterParams,
  ProductWithDetails,
  ReviewWithAuthor,
} from '@/types/store';

export interface CategoryWithCount extends Category {
  productCount: number;
}

export interface PaginatedProductsResult {
  items: ProductWithDetails[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export async function fetchCategories(): Promise<CategoryWithCount[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*, products(count)')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) throw error;

  return (data ?? []).map((row) => {
    const { products, ...cat } = row as Category & { products?: Array<{ count: number }> };
    return {
      ...cat,
      productCount: products?.[0]?.count ?? 0,
    };
  });
}

export async function fetchBrands(): Promise<BrandWithCount[]> {
  const [productsRes, brandsRes] = await Promise.all([
    supabase
      .from('products')
      .select('brand')
      .eq('is_active', true)
      .eq('status', 'published')
      .not('brand', 'is', null),
    supabase.from('brands').select('*').eq('is_active', true),
  ]);

  if (productsRes.error) throw productsRes.error;

  const brandMeta = new Map<string, Brand>();
  for (const b of brandsRes.data ?? []) {
    brandMeta.set(b.name.toLowerCase(), b);
  }

  const counts = new Map<string, number>();
  for (const row of productsRes.data ?? []) {
    const trimmed = row.brand?.trim();
    if (trimmed) {
      counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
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
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || b.count - a.count || a.name.localeCompare(b.name));
}

export async function fetchPriceBounds(): Promise<{ min: number; max: number }> {
  const [minRes, maxRes] = await Promise.all([
    supabase
      .from('products')
      .select('price')
      .eq('is_active', true)
      .eq('status', 'published')
      .not('price', 'is', null)
      .order('price', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('products')
      .select('price')
      .eq('is_active', true)
      .eq('status', 'published')
      .not('price', 'is', null)
      .order('price', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (minRes.error) throw minRes.error;
  if (maxRes.error) throw maxRes.error;

  const min = Math.floor(minRes.data?.price ?? 0);
  const max = Math.ceil(maxRes.data?.price ?? 25000);
  return { min, max: Math.max(max, min + 100) };
}

function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[,()]/g, ' ').replace(/[%_]/g, '').trim();
}

export async function fetchProducts(
  params: ProductFilterParams,
): Promise<PaginatedProductsResult> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.max(1, Math.min(48, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let categoryId: string | undefined;
  if (params.categorySlug) {
    const { data: catData, error: catErr } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', params.categorySlug)
      .maybeSingle();
    if (catErr) throw catErr;
    if (!catData) {
      return { items: [], totalCount: 0, page, pageSize };
    }
    categoryId = catData.id;
  }

  let query = supabase
    .from('products')
    .select(
      '*, category:categories(id, slug, name), product_images(id, product_id, url, storage_path, alt, sort_order, is_primary, deleted_at, created_at)',
      { count: 'exact' },
    )
    .eq('is_active', true)
    .eq('status', 'published');

  if (categoryId) {
    query = query.eq('category_id', categoryId);
  }

  if (params.brands && params.brands.length > 0) {
    query = query.in('brand', params.brands);
  }

  if (params.query) {
    const safe = sanitizeSearchTerm(params.query);
    if (safe.length > 0) {
      query = query.or(
        `name.ilike.%${safe}%,sku.ilike.%${safe}%,brand.ilike.%${safe}%,description.ilike.%${safe}%`,
      );
    }
  }

  if (params.minPrice !== undefined && !Number.isNaN(params.minPrice)) {
    query = query.gte('price', params.minPrice);
  }

  if (params.maxPrice !== undefined && !Number.isNaN(params.maxPrice)) {
    query = query.lte('price', params.maxPrice);
  }

  if (params.inStockOnly) {
    query = query.gt('stock_qty', 0);
  }

  if (params.bestSellersOnly) {
    query = query.eq('is_best_seller', true);
  }
  if (params.featuredOnly) {
    query = query.eq('is_featured', true);
  }
  if (params.newArrivalsOnly) {
    query = query.eq('is_new_arrival', true);
  }

  switch (params.sort) {
    case 'price_asc':
      query = query.order('price', { ascending: true, nullsFirst: false }).order('sku', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('price', { ascending: false, nullsFirst: false }).order('sku', { ascending: true });
      break;
    case 'newest':
      query = query.order('created_at', { ascending: false }).order('sku', { ascending: true });
      break;
    case 'name':
      query = query.order('name', { ascending: true }).order('sku', { ascending: true });
      break;
    case 'popularity':
    default:
      query = query.order('popularity', { ascending: false }).order('sku', { ascending: true });
      break;
  }

  if (params.dealsOnly || params.sort === 'discount') {
    const { data, error } = await query.limit(200);
    if (error) throw error;
    const sorted = ((data ?? []) as unknown as ProductWithDetails[])
      .map((item) => ({
        ...item,
        product_images: [...(item.product_images ?? [])]
          .filter((img) => !img.deleted_at)
          .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
      }))
      .filter((item) =>
        params.dealsOnly
          ? item.mrp !== null && item.price !== null && item.mrp > item.price
          : true,
      )
      .sort((a, b) => {
        const discA = a.mrp && a.price && a.mrp > a.price ? (a.mrp - a.price) / a.mrp : 0;
        const discB = b.mrp && b.price && b.mrp > b.price ? (b.mrp - b.price) / b.mrp : 0;
        return discB - discA;
      });
    return {
      items: sorted.slice(from, to + 1),
      totalCount: sorted.length,
      page,
      pageSize,
    };
  }

  const { data, error, count } = await query.range(from, to);
  if (error) throw error;

  const items = ((data ?? []) as unknown as ProductWithDetails[]).map((item) => ({
    ...item,
    product_images: [...(item.product_images ?? [])]
      .filter((img) => !img.deleted_at)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
  }));

  return {
    items,
    totalCount: count ?? items.length,
    page,
    pageSize,
  };
}

export async function fetchProductsByIds(ids: string[]): Promise<ProductWithDetails[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from('products')
    .select(
      '*, category:categories(id, slug, name), product_images(id, product_id, url, storage_path, alt, sort_order, is_primary, deleted_at, created_at)',
    )
    .in('id', ids)
    .eq('is_active', true)
    .eq('status', 'published');

  if (error) throw error;
  return ((data ?? []) as unknown as ProductWithDetails[]).map((item) => ({
    ...item,
    product_images: [...(item.product_images ?? [])]
      .filter((img) => !img.deleted_at)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
  }));
}

export async function fetchProductBySlug(slug: string): Promise<ProductWithDetails | null> {
  const { data, error } = await supabase
    .from('products')
    .select(
      '*, category:categories(id, slug, name), product_images(id, product_id, url, storage_path, alt, sort_order, is_primary, deleted_at, created_at)',
    )
    .eq('slug', slug)
    .eq('is_active', true)
    .eq('status', 'published')
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const typed = data as unknown as ProductWithDetails;
  return {
    ...typed,
    product_images: [...(typed.product_images ?? [])]
      .filter((img) => !img.deleted_at)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
  };
}

export async function fetchRelatedProducts(
  categoryId: string,
  excludeProductId: string,
  limit = 4,
): Promise<ProductWithDetails[]> {
  const { data, error } = await supabase
    .from('products')
    .select(
      '*, category:categories(id, slug, name), product_images(id, product_id, url, storage_path, alt, sort_order, is_primary, deleted_at, created_at)',
    )
    .eq('category_id', categoryId)
    .eq('is_active', true)
    .eq('status', 'published')
    .neq('id', excludeProductId)
    .order('popularity', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return ((data ?? []) as unknown as ProductWithDetails[]).map((item) => ({
    ...item,
    product_images: [...(item.product_images ?? [])]
      .filter((img) => !img.deleted_at)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
  }));
}

export async function fetchProductReviews(productId: string): Promise<ReviewWithAuthor[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, profile:profiles(full_name)')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as ReviewWithAuthor[];
}

export async function fetchBusinessSettings(): Promise<BusinessSettings | null> {
  const { data } = await supabase.from('business_settings').select('*').eq('id', 1).maybeSingle();
  return data ?? null;
}

export async function fetchHomepageContent(): Promise<HomepageContentRow | null> {
  const { data } = await supabase.from('homepage_content').select('*').eq('id', 1).maybeSingle();
  return data ?? null;
}
