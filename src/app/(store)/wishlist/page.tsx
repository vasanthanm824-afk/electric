'use client';

import Link from 'next/link';
import { Heart } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { useAuth } from '@/features/auth/useAuth';
import { useWishlist } from '@/hooks/useWishlist';

export default function WishlistPage() {
  const { user } = useAuth();
  const { items, isLoading } = useWishlist();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-volt-navy mb-6">
        Saved Wishlist
      </h1>

      {!user ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
          <Heart className="mx-auto h-10 w-10 text-slate-300 mb-3" />
          <p className="font-display text-lg font-bold text-volt-navy">Sign in to view your wishlist</p>
          <Link
            href="/login?next=/wishlist"
            className="mt-4 inline-block rounded-xl bg-volt-orange px-6 py-2.5 text-sm font-bold text-white"
          >
            Sign In
          </Link>
        </div>
      ) : isLoading ? (
        <p className="text-sm text-slate-500">Loading saved items...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
          <Heart className="mx-auto h-10 w-10 text-slate-300 mb-3" />
          <p className="font-display text-lg font-bold text-volt-navy">No saved items yet</p>
          <Link
            href="/products"
            className="mt-4 inline-block rounded-xl bg-volt-orange px-6 py-2.5 text-sm font-bold text-white"
          >
            Explore Electrical Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
