'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/useAuth';
import { toggleWishlistItem } from '@/services/wishlistService';
import { useCartDataStore } from '@/stores/cartDataStore';
import { useUiStore } from '@/stores/uiStore';
import type { ProductWithDetails } from '@/types/store';

export function useWishlist() {
  const { user } = useAuth();
  const router = useRouter();
  const pushToast = useUiStore((s) => s.pushToast);
  const items = useCartDataStore((s) => s.wishlistItems);
  const isLoading = useCartDataStore((s) => s.isLoadingWishlist);
  const loadWishlist = useCartDataStore((s) => s.loadWishlist);
  const [isToggling, setIsToggling] = useState(false);

  const wishlistIds = useMemo(() => new Set(items.map((p) => p.id)), [items]);

  const toggle = async (product: ProductWithDetails) => {
    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: 'Please sign in to save items to your wishlist.',
        variant: 'info',
      });
      router.push('/login');
      return;
    }

    setIsToggling(true);
    try {
      const currentlySaved = wishlistIds.has(product.id);
      const saved = await toggleWishlistItem(user.id, product.id, currentlySaved);
      await loadWishlist(user.id);
      pushToast({
        title: saved ? 'Saved to wishlist' : 'Removed from wishlist',
        description: product.name,
        variant: 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Wishlist update failed',
        description: err instanceof Error ? err.message : 'Unable to update wishlist',
        variant: 'error',
      });
    } finally {
      setIsToggling(false);
    }
  };

  return {
    items,
    wishlistIds,
    isLoading,
    isWishlisted: (productId: string) => wishlistIds.has(productId),
    toggle,
    isToggling,
  };
}
