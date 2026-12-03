'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/features/auth/useAuth';
import { clampQuantity, isProductPurchasable } from '@/lib/pricing';
import { removeUserCartItem, upsertUserCartItem } from '@/services/cartService';
import { useCartDataStore } from '@/stores/cartDataStore';
import { useGuestCartStore } from '@/stores/guestCartStore';
import { useUiStore } from '@/stores/uiStore';
import type { CartItemWithProduct, ProductWithDetails } from '@/types/store';

export function useCart() {
  const { user } = useAuth();
  const pushToast = useUiStore((s) => s.pushToast);
  const guestEntries = useGuestCartStore((s) => s.items);
  const addGuestItem = useGuestCartStore((s) => s.addItem);
  const setGuestQuantity = useGuestCartStore((s) => s.setQuantity);
  const removeGuestItem = useGuestCartStore((s) => s.removeItem);

  const userItems = useCartDataStore((s) => s.userItems);
  const guestProducts = useCartDataStore((s) => s.guestProducts);
  const isLoadingCart = useCartDataStore((s) => s.isLoadingCart);
  const loadUserCart = useCartDataStore((s) => s.loadUserCart);
  const loadGuestProducts = useCartDataStore((s) => s.loadGuestProducts);

  const [isUpdating, setIsUpdating] = useState(false);

  const guestIdsKey = useMemo(
    () => guestEntries.map((i) => i.productId).sort().join(','),
    [guestEntries],
  );

  useEffect(() => {
    if (user?.id) return;
    const ids = guestIdsKey ? guestIdsKey.split(',') : [];
    const loadedSet = new Set(guestProducts.map((p) => p.id));
    const missing = ids.filter((id) => !loadedSet.has(id));
    if (missing.length > 0) {
      void loadGuestProducts(ids);
    }
  }, [user?.id, guestIdsKey, guestProducts, loadGuestProducts]);

  const items: CartItemWithProduct[] = useMemo(() => {
    if (user) {
      return userItems;
    }
    const prodMap = new Map(guestProducts.map((p) => [p.id, p]));
    return guestEntries
      .map((entry) => {
        const product = prodMap.get(entry.productId);
        if (!product) return null;
        return {
          id: entry.productId,
          productId: entry.productId,
          quantity: clampQuantity(entry.quantity, product.stock_qty) || entry.quantity,
          product,
        };
      })
      .filter((x): x is CartItemWithProduct => x !== null);
  }, [user, userItems, guestEntries, guestProducts]);

  const addItem = async (product: ProductWithDetails, quantity = 1) => {
    if (!isProductPurchasable(product)) {
      pushToast({
        title: 'Unavailable',
        description:
          product.price === null
            ? 'This item is marked Price on request.'
            : 'This item is currently out of stock.',
        variant: 'warning',
      });
      return;
    }

    const existing = items.find((i) => i.productId === product.id);
    const nextQty = clampQuantity((existing?.quantity ?? 0) + quantity, product.stock_qty);

    if (user) {
      setIsUpdating(true);
      try {
        await upsertUserCartItem(user.id, product.id, nextQty, product.stock_qty);
        await loadUserCart(user.id);
      } catch (err) {
        pushToast({
          title: 'Cart update failed',
          description: err instanceof Error ? err.message : 'Unable to add item',
          variant: 'error',
        });
        return;
      } finally {
        setIsUpdating(false);
      }
    } else {
      addGuestItem(product.id, quantity, product.stock_qty);
      const currentLoaded = useCartDataStore.getState().guestProducts;
      if (!currentLoaded.some((p) => p.id === product.id)) {
        useCartDataStore.setState({ guestProducts: [...currentLoaded, product] });
      }
    }

    pushToast({
      title: 'Added to cart',
      description: `${product.name} (Qty: ${nextQty})`,
      variant: 'success',
    });
  };

  const updateQuantity = async (product: ProductWithDetails, quantity: number) => {
    if (user) {
      setIsUpdating(true);
      try {
        await upsertUserCartItem(user.id, product.id, quantity, product.stock_qty);
        await loadUserCart(user.id);
      } catch (err) {
        pushToast({
          title: 'Cart update failed',
          description: err instanceof Error ? err.message : 'Unable to update quantity',
          variant: 'error',
        });
      } finally {
        setIsUpdating(false);
      }
    } else {
      setGuestQuantity(product.id, quantity, product.stock_qty);
    }
  };

  const removeItem = async (productId: string) => {
    if (user) {
      setIsUpdating(true);
      try {
        await removeUserCartItem(user.id, productId);
        await loadUserCart(user.id);
      } catch (err) {
        pushToast({
          title: 'Could not remove item',
          description: err instanceof Error ? err.message : 'Remove failed',
          variant: 'error',
        });
      } finally {
        setIsUpdating(false);
      }
    } else {
      removeGuestItem(productId);
    }
  };

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + (item.product.price ?? 0) * item.quantity, 0),
    [items],
  );

  const hasDemoItems = useMemo(
    () => items.some((item) => item.product.is_demo_data),
    [items],
  );

  return {
    items,
    totalCount,
    subtotal,
    hasDemoItems,
    isLoading: isLoadingCart,
    isUpdating,
    addItem,
    updateQuantity,
    removeItem,
    refresh: () => (user ? loadUserCart(user.id) : Promise.resolve()),
  };
}
