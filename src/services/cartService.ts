import { clampQuantity } from '../lib/pricing';
import { supabase } from '../lib/supabase';
import type { GuestCartEntry } from '../stores/guestCartStore';
import type { CartItemWithProduct, ProductWithDetails } from '../types/store';

export interface UserCartResult {
  cartId: string;
  items: CartItemWithProduct[];
}

async function ensureUserCartId(userId: string): Promise<string> {
  const { data: existing, error: selectErr } = await supabase
    .from('carts')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (selectErr) throw selectErr;
  if (existing) return existing.id;

  const { data: created, error: insertErr } = await supabase
    .from('carts')
    .insert({ user_id: userId })
    .select('id')
    .single();

  if (insertErr) throw insertErr;
  return created.id;
}

export async function fetchUserCart(userId: string): Promise<UserCartResult> {
  const cartId = await ensureUserCartId(userId);
  const { data, error } = await supabase
    .from('cart_items')
    .select(
      'id, product_id, quantity, product:products(*, category:categories(id, slug, name), product_images(*))',
    )
    .eq('cart_id', cartId)
    .order('id', { ascending: true });

  if (error) throw error;

  const items: CartItemWithProduct[] = (data ?? [])
    .filter((row) => Boolean(row.product))
    .map((row) => {
      const product = row.product as unknown as ProductWithDetails;
      return {
        id: row.id,
        productId: row.product_id,
        quantity: row.quantity,
        product: {
          ...product,
          product_images: [...(product.product_images ?? [])].sort(
            (a, b) => a.sort_order - b.sort_order,
          ),
        },
      };
    });

  return { cartId, items };
}

export async function upsertUserCartItem(
  userId: string,
  productId: string,
  quantity: number,
  stockQty: number,
): Promise<void> {
  const cartId = await ensureUserCartId(userId);
  if (quantity <= 0 || stockQty <= 0) {
    const { error } = await supabase
      .from('cart_items')
      .delete()
      .eq('cart_id', cartId)
      .eq('product_id', productId);
    if (error) throw error;
    return;
  }

  const clamped = clampQuantity(quantity, stockQty);
  const { error } = await supabase
    .from('cart_items')
    .upsert(
      { cart_id: cartId, product_id: productId, quantity: clamped },
      { onConflict: 'cart_id,product_id' },
    );

  if (error) throw error;
}

export async function removeUserCartItem(userId: string, productId: string): Promise<void> {
  const cartId = await ensureUserCartId(userId);
  const { error } = await supabase
    .from('cart_items')
    .delete()
    .eq('cart_id', cartId)
    .eq('product_id', productId);
  if (error) throw error;
}

export async function mergeGuestCartToUser(
  userId: string,
  guestItems: GuestCartEntry[],
): Promise<void> {
  if (guestItems.length === 0) return;

  const { cartId, items: existingItems } = await fetchUserCart(userId);
  const existingMap = new Map(existingItems.map((item) => [item.productId, item.quantity]));

  const ids = guestItems.map((i) => i.productId);
  const { data: products, error: prodErr } = await supabase
    .from('products')
    .select('id, stock_qty, is_active, price')
    .in('id', ids);

  if (prodErr) throw prodErr;

  const productMap = new Map((products ?? []).map((p) => [p.id, p]));
  const upserts: Array<{ cart_id: string; product_id: string; quantity: number }> = [];

  for (const guestItem of guestItems) {
    const prod = productMap.get(guestItem.productId);
    if (!prod || !prod.is_active || prod.price === null || prod.stock_qty <= 0) continue;
    const combined = (existingMap.get(guestItem.productId) ?? 0) + guestItem.quantity;
    const clamped = clampQuantity(combined, prod.stock_qty);
    if (clamped > 0) {
      upserts.push({ cart_id: cartId, product_id: guestItem.productId, quantity: clamped });
    }
  }

  if (upserts.length > 0) {
    const { error } = await supabase
      .from('cart_items')
      .upsert(upserts, { onConflict: 'cart_id,product_id' });
    if (error) throw error;
  }
}
