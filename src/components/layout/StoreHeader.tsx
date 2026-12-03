'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  ChevronDown,
  Grid2x2,
  Heart,
  Home,
  LogOut,
  Menu,
  Search,
  Shield,
  ShoppingCart,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { useCart } from '@/hooks/useCart';
import { useDebounce } from '@/hooks/useDebounce';
import { useWishlist } from '@/hooks/useWishlist';
import { formatINR } from '@/lib/pricing';
import { fetchProducts, type CategoryWithCount } from '@/services/catalogService';
import { useUiStore } from '@/stores/uiStore';
import type { BusinessSettings, ProductWithDetails } from '@/types/store';

interface StoreHeaderProps {
  categories: CategoryWithCount[];
  businessSettings: BusinessSettings | null;
  announcementText?: string;
  announcementActive?: boolean;
}

const TOP_NAV_CATEGORIES = [
  { label: 'Fans', href: '/products?category=fans-ventilation' },
  { label: 'Lights', href: '/products?category=lighting' },
  { label: 'Wires & Cables', href: '/products?category=wires-cables' },
  { label: 'Switches', href: '/products?category=switches-sockets' },
  { label: 'MCB & Protection', href: '/products?category=mcb-rccb-distribution' },
  { label: 'Distribution Boards', href: '/products?category=distribution-panel-accessories' },
  { label: 'Accessories', href: '/products?category=electrical-hardware-consumables' },
  { label: 'Deals', href: '/products?deals=true' },
];

export function StoreHeader({
  categories,
  businessSettings,
  announcementText,
  announcementActive = true,
}: StoreHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, isAdmin, isApprovedWholesale, signOut } = useAuth();
  const { totalCount } = useCart();
  const { items: wishlistItems } = useWishlist();
  const { openCartDrawer } = useUiStore();

  const [searchValue, setSearchValue] = useState('');
  const debouncedQuery = useDebounce(searchValue, 260);
  const [suggestions, setSuggestions] = useState<ProductWithDetails[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [allCatsOpen, setAllCatsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const catsRef = useRef<HTMLDivElement>(null);

  const freeThreshold = businessSettings?.free_shipping_threshold ?? 1999;
  const displayAnnouncement =
    announcementText && !announcementText.includes('configure announcements')
      ? announcementText
      : `Free Delivery on orders above ${formatINR(freeThreshold)}`;

  useEffect(() => {
    setAllCatsOpen(false);
    setMobileMenuOpen(false);
    setShowSuggestions(false);
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
      if (catsRef.current && !catsRef.current.contains(e.target as Node)) {
        setAllCatsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    let active = true;
    fetchProducts({ query: q, page: 1, pageSize: 6 })
      .then((res) => {
        if (active) setSuggestions(res.items);
      })
      .catch(() => {
        if (active) setSuggestions([]);
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    setShowSuggestions(false);
    setMobileMenuOpen(false);
    router.push(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products');
  };

  const businessName = businessSettings?.business_name || 'VOLT';

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-white shadow-sm">
        {/* Top Navy Utility / Announcement Bar */}
        {announcementActive && (
          <div className="bg-volt-navy text-white text-xs">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
              <div className="flex items-center gap-1.5 truncate font-medium">
                <Zap className="h-3.5 w-3.5 text-volt-orange shrink-0 fill-current" />
                <span className="truncate">{displayAnnouncement}</span>
              </div>

              <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-slate-200">
                <Link href="/track-order" className="hidden sm:inline hover:text-volt-orange transition">
                  Track Order
                </Link>
                <span className="hidden sm:inline text-slate-600">|</span>
                <Link href="/help" className="hidden md:inline hover:text-volt-orange transition">
                  Help
                </Link>
                <span className="hidden md:inline text-slate-600">|</span>
                <Link href="/contact" className="hidden sm:inline hover:text-volt-orange transition">
                  Contact
                </Link>
                <Link
                  href="/wholesale"
                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 hover:bg-white/20 transition"
                >
                  <Building2 className="h-3 w-3" />
                  {isApprovedWholesale ? 'B2B Portal' : 'Wholesale'}
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1 rounded-full bg-volt-orange px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-volt-orange-hover transition"
                  >
                    <Shield className="h-3 w-3" />
                    Admin
                  </Link>
                )}
                {user ? (
                  <div className="flex items-center gap-2">
                    <Link
                      href="/account"
                      className="inline-flex items-center gap-1 font-medium text-white hover:text-volt-orange transition"
                    >
                      <User className="h-3.5 w-3.5" />
                      <span className="max-w-[96px] truncate">
                        {profile?.full_name || user.email?.split('@')[0] || 'Account'}
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      title="Sign out"
                      aria-label="Sign out"
                      className="text-slate-300 hover:text-volt-orange transition"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1 font-medium text-white hover:text-volt-orange transition"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>Login / Register</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Main White Header: Logo, Search Bar, Wishlist & Cart */}
        <div className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            {/* Brand Logo */}
            <Link href="/" className="flex items-center gap-2 shrink-0">
              {businessSettings?.logo_url ? (
                <img
                  src={businessSettings.logo_url}
                  alt={businessName}
                  className="h-9 w-auto object-contain"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-volt-orange/10 text-volt-orange">
                  <Zap className="h-6 w-6 fill-current" />
                </span>
              )}
              <span className="font-display text-2xl font-extrabold tracking-tight text-volt-navy">
                {businessName.startsWith('VOLT') ? 'VOLT' : businessName}
              </span>
            </Link>

            {/* Centered Search Bar */}
            <div ref={searchContainerRef} className="relative hidden md:block flex-1 max-w-2xl mx-4">
              <form onSubmit={handleSearch} className="flex w-full overflow-hidden rounded-lg border border-slate-300 bg-slate-50 focus-within:border-volt-navy focus-within:bg-white focus-within:ring-2 focus-within:ring-volt-navy/15 transition">
                <input
                  type="search"
                  value={searchValue}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setSearchValue(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder="Search for fans, lights, wires, MCBs, or SKU..."
                  aria-label="Search electrical products"
                  className="w-full bg-transparent px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Search"
                  className="flex items-center justify-center bg-volt-navy px-5 text-white hover:bg-volt-surface transition"
                >
                  <Search className="h-4 w-4" />
                </button>
              </form>

              {/* Live Search Suggestions Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
                  <div className="divide-y divide-slate-100">
                    {suggestions.map((item) => (
                      <Link
                        key={item.id}
                        href={`/product/${item.slug}`}
                        onClick={() => setShowSuggestions(false)}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50 transition"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            {item.brand || 'Electrical'} • {item.sku}
                          </p>
                        </div>
                        <span className="shrink-0 font-display text-sm font-bold text-volt-navy">
                          {formatINR(item.price)}
                        </span>
                      </Link>
                    ))}
                  </div>
                  <Link
                    href={`/products?q=${encodeURIComponent(searchValue.trim())}`}
                    onClick={() => setShowSuggestions(false)}
                    className="block bg-slate-50 px-4 py-2 text-center text-xs font-semibold text-volt-orange hover:underline"
                  >
                    See all results for &ldquo;{searchValue.trim()}&rdquo;
                  </Link>
                </div>
              )}
            </div>

            {/* Right Icons */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <Link
                href="/wishlist"
                aria-label="Wishlist"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-volt-orange hover:text-volt-orange transition"
              >
                <Heart className="h-4.5 w-4.5" />
                {user && wishlistItems.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {wishlistItems.length}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={openCartDrawer}
                aria-label={`Open shopping cart with ${totalCount} items`}
                className="relative flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-slate-800 hover:border-volt-orange transition"
              >
                <ShoppingCart className="h-5 w-5 text-volt-navy" />
                <span className="hidden sm:inline text-sm font-semibold text-volt-navy">Cart</span>
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-volt-orange px-1.5 text-[11px] font-bold text-white">
                  {totalCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label="Toggle mobile menu"
                className="flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-volt-navy"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="md:hidden px-4 pb-3">
            <form onSubmit={handleSearch} className="flex overflow-hidden rounded-lg border border-slate-300 bg-slate-50">
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search fans, lights, wires, SKU..."
                aria-label="Mobile product search"
                className="w-full bg-transparent px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="bg-volt-navy px-4 text-white"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Category Navigation Bar */}
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2 sm:px-6 lg:px-8">
            {/* All Categories Orange Button + Mega Dropdown */}
            <div ref={catsRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setAllCatsOpen(!allCatsOpen)}
                aria-expanded={allCatsOpen}
                className="inline-flex items-center gap-2 rounded-lg bg-volt-orange px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-volt-orange-hover transition shadow-sm"
              >
                <Menu className="h-4 w-4" />
                <span>All Categories</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${allCatsOpen ? 'rotate-180' : ''}`} />
              </button>

              {allCatsOpen && (
                <div className="absolute left-0 top-full mt-2 z-50 w-[min(92vw,680px)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
                  <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-display text-sm font-bold text-volt-navy">
                      All {categories.length} Electrical Departments
                    </span>
                    <Link
                      href="/products"
                      onClick={() => setAllCatsOpen(false)}
                      className="text-xs font-semibold text-volt-orange hover:underline"
                    >
                      View Full Catalog →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-[60vh] overflow-y-auto">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/products?category=${encodeURIComponent(cat.slug)}`}
                        onClick={() => setAllCatsOpen(false)}
                        className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-volt-navy transition"
                      >
                        <span className="truncate">{cat.name}</span>
                        <span className="ml-2 font-mono text-[11px] text-slate-400">
                          {cat.productCount}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Horizontal Category Links */}
            <nav
              aria-label="Category navigation"
              className="flex items-center gap-5 overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-slate-700"
            >
              {TOP_NAV_CATEGORIES.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="whitespace-nowrap py-1 hover:text-volt-orange transition"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white px-4 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <Link href="/products" className="rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-800">
                All Products
              </Link>
              <Link href="/wholesale" className="rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-800">
                Wholesale B2B
              </Link>
              <Link href="/track-order" className="rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-800">
                Track Order
              </Link>
              <Link href="/contact" className="rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-800">
                Contact Us
              </Link>
              {isAdmin && (
                <Link href="/admin" className="col-span-2 rounded-lg bg-volt-navy px-3 py-2 font-semibold text-white text-center">
                  Open Admin Portal
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom App Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-0 inset-x-0 z-40 flex md:hidden items-center justify-around border-t border-slate-200 bg-white/95 backdrop-blur-md py-2 text-[11px] font-medium text-slate-600"
      >
        <Link href="/" className={`flex flex-col items-center gap-0.5 ${pathname === '/' ? 'text-volt-orange' : ''}`}>
          <Home className="h-5 w-5" />
          <span>Home</span>
        </Link>
        <Link
          href="/products"
          className={`flex flex-col items-center gap-0.5 ${pathname.startsWith('/products') ? 'text-volt-orange' : ''}`}
        >
          <Grid2x2 className="h-5 w-5" />
          <span>Catalog</span>
        </Link>
        <button
          type="button"
          onClick={openCartDrawer}
          className="relative flex flex-col items-center gap-0.5"
        >
          <ShoppingCart className="h-5 w-5" />
          <span>Cart</span>
          {totalCount > 0 && (
            <span className="absolute -top-1 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-volt-orange px-1 text-[9px] font-bold text-white">
              {totalCount}
            </span>
          )}
        </button>
        <Link
          href={user ? '/account' : '/login'}
          className={`flex flex-col items-center gap-0.5 ${pathname.startsWith('/account') ? 'text-volt-orange' : ''}`}
        >
          <User className="h-5 w-5" />
          <span>{user ? 'Account' : 'Login'}</span>
        </Link>
      </nav>
    </>
  );
}
