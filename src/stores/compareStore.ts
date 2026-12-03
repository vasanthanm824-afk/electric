'use client';

import { create } from 'zustand';
import type { ProductWithDetails } from '@/types/store';

interface CompareState {
  items: ProductWithDetails[];
  isOpen: boolean;
  toggleItem: (product: ProductWithDetails) => { added: boolean; limitReached?: boolean };
  removeItem: (productId: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
}

export const useCompareStore = create<CompareState>((set, get) => ({
  items: [],
  isOpen: false,
  toggleItem: (product) => {
    const current = get().items;
    const exists = current.some((p) => p.id === product.id);
    if (exists) {
      set({ items: current.filter((p) => p.id !== product.id) });
      return { added: false };
    }
    if (current.length >= 4) {
      return { added: false, limitReached: true };
    }
    set({ items: [...current, product] });
    return { added: true };
  },
  removeItem: (productId) =>
    set((state) => ({ items: state.items.filter((p) => p.id !== productId) })),
  clear: () => set({ items: [], isOpen: false }),
  setOpen: (open) => set({ isOpen: open }),
}));
