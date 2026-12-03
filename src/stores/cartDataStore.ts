'use client';

import { create } from 'zustand';
import { fetchUserCart } from '@/services/cartService';
import { fetchProductsByIds } from '@/services/catalogService';
import { fetchWishlistProducts } from '@/services/wishlistService';
import type { CartItemWithProduct, ProductWithDetails } from '@/types/store';

interface CartDataState {
  userItems: CartItemWithProduct[];
  guestProducts: ProductWithDetails[];
  wishlistItems: ProductWithDetails[];
  isLoadingCart: boolean;
  isLoadingWishlist: boolean;
  loadUserCart: (userId: string) => Promise<void>;
  loadGuestProducts: (ids: string[]) => Promise<void>;
  loadWishlist: (userId: string) => Promise<void>;
  clearUserData: () => void;
}

export const useCartDataStore = create<CartDataState>((set) => ({
  userItems: [],
  guestProducts: [],
  wishlistItems: [],
  isLoadingCart: false,
  isLoadingWishlist: false,
  loadUserCart: async (userId: string) => {
    set({ isLoadingCart: true });
    try {
      const res = await fetchUserCart(userId);
      set({ userItems: res.items, isLoadingCart: false });
    } catch {
      set({ isLoadingCart: false });
    }
  },
  loadGuestProducts: async (ids: string[]) => {
    if (ids.length === 0) {
      set({ guestProducts: [], isLoadingCart: false });
      return;
    }
    set({ isLoadingCart: true });
    try {
      const prods = await fetchProductsByIds(ids);
      set({ guestProducts: prods, isLoadingCart: false });
    } catch {
      set({ isLoadingCart: false });
    }
  },
  loadWishlist: async (userId: string) => {
    set({ isLoadingWishlist: true });
    try {
      const items = await fetchWishlistProducts(userId);
      set({ wishlistItems: items, isLoadingWishlist: false });
    } catch {
      set({ isLoadingWishlist: false });
    }
  },
  clearUserData: () =>
    set({ userItems: [], wishlistItems: [], isLoadingCart: false, isLoadingWishlist: false }),
}));
