import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { clampQuantity } from '../lib/pricing';

export interface GuestCartEntry {
  productId: string;
  quantity: number;
}

interface GuestCartState {
  items: GuestCartEntry[];
  addItem: (productId: string, quantity: number, stockQty: number) => void;
  setQuantity: (productId: string, quantity: number, stockQty: number) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
}

export const useGuestCartStore = create<GuestCartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (productId, quantity, stockQty) => {
        if (stockQty <= 0) return;
        const existing = get().items.find((i) => i.productId === productId);
        const nextQty = clampQuantity((existing?.quantity ?? 0) + quantity, stockQty);
        if (nextQty <= 0) return;
        set((state) => ({
          items: existing
            ? state.items.map((i) => (i.productId === productId ? { ...i, quantity: nextQty } : i))
            : [...state.items, { productId, quantity: nextQty }],
        }));
      },
      setQuantity: (productId, quantity, stockQty) => {
        if (quantity <= 0 || stockQty <= 0) {
          set((state) => ({ items: state.items.filter((i) => i.productId !== productId) }));
          return;
        }
        const clamped = clampQuantity(quantity, stockQty);
        set((state) => ({
          items: state.items.map((i) =>
            i.productId === productId ? { ...i, quantity: clamped } : i,
          ),
        }));
      },
      removeItem: (productId) =>
        set((state) => ({ items: state.items.filter((i) => i.productId !== productId) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'volt-guest-cart',
    },
  ),
);
