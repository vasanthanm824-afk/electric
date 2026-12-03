import { supabase } from '../lib/supabase';
import type { ProductWithDetails } from '../types/store';

export async function fetchWishlistProducts(userId: string): Promise<ProductWithDetails[]> {
  const { data, error } = await supabase
    .from('wishlist_items')
    .select(
      'product_id, created_at, product:products(*, category:categories(id, slug, name), product_images(*))',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? [])
    .filter((row) => Boolean(row.product))
    .map((row) => {
      const prod = row.product as unknown as ProductWithDetails;
      return {
        ...prod,
        product_images: [...(prod.product_images ?? [])].sort(
          (a, b) => a.sort_order - b.sort_order,
        ),
      };
    });
}

export async function toggleWishlistItem(
  userId: string,
  productId: string,
  currentlySaved: boolean,
): Promise<boolean> {
  if (currentlySaved) {
    const { error } = await supabase
      .from('wishlist_items')
      .delete()
      .eq('user_id', userId)
      .eq('product_id', productId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase
    .from('wishlist_items')
    .upsert({ user_id: userId, product_id: productId }, { onConflict: 'user_id,product_id' });
  if (error) throw error;
  return true;
}
