import type { Tables, Enums, Json } from './database.types';

export type Category = Tables<'categories'>;
export type Product = Tables<'products'>;
export type ProductImage = Tables<'product_images'>;
export type Profile = Tables<'profiles'>;
export type Address = Tables<'addresses'>;
export type Cart = Tables<'carts'>;
export type CartItem = Tables<'cart_items'>;
export type WishlistItem = Tables<'wishlist_items'>;
export type Order = Tables<'orders'>;
export type OrderItem = Tables<'order_items'>;
export type OrderEvent = Tables<'order_events'>;
export type Review = Tables<'reviews'>;
export type InventoryMovement = Tables<'inventory_movements'>;
export type BusinessSettings = Tables<'business_settings'>;
export type Brand = Tables<'brands'>;
export type HomepageContentRow = Tables<'homepage_content'>;
export type WholesaleTier = Tables<'wholesale_tiers'>;
export type WholesaleApplication = Tables<'wholesale_applications'>;
export type Quotation = Tables<'quotations'>;
export type QuotationItem = Tables<'quotation_items'>;
export type Coupon = Tables<'coupons'>;
export type Invoice = Tables<'invoices'>;

export type UserRole = Enums<'user_role'>;
export type OrderStatus = Enums<'order_status'>;
export type PaymentMethod = Enums<'payment_method'>;
export type PaymentStatus = Enums<'payment_status'>;

export type AdminRoleKey =
  | 'super_admin'
  | 'admin'
  | 'inventory_manager'
  | 'order_manager'
  | 'staff';

export type AdminPermissionKey =
  | 'products'
  | 'photos'
  | 'inventory'
  | 'orders'
  | 'wholesale'
  | 'customers'
  | 'pricing'
  | 'settings'
  | 'roles'
  | 'payments_config'
  | 'delete_permanent'
  | 'audit';

export type ProductSpecifications = Record<string, Json>;

export interface ProductWithDetails extends Product {
  category: Pick<Category, 'id' | 'slug' | 'name'> | null;
  product_images: ProductImage[];
}

export interface WholesaleResolvedPricing {
  unitPrice: number;
  minOrderQty: number;
  tierName: string;
}

export interface ProductWithWholesale extends ProductWithDetails {
  wholesalePrice?: WholesaleResolvedPricing | null;
}

export interface ReviewWithAuthor extends Review {
  profile: Pick<Profile, 'full_name'> | null;
}

export interface CartItemWithProduct {
  id: string;
  productId: string;
  quantity: number;
  product: ProductWithDetails;
}

export type ProductSortOption =
  | 'popularity'
  | 'price_asc'
  | 'price_desc'
  | 'newest'
  | 'name'
  | 'discount';

export interface ProductFilterParams {
  query?: string;
  categorySlug?: string;
  brands?: string[];
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  dealsOnly?: boolean;
  bestSellersOnly?: boolean;
  featuredOnly?: boolean;
  newArrivalsOnly?: boolean;
  sort?: ProductSortOption;
  page?: number;
  pageSize?: number;
}

export interface BrandWithCount {
  name: string;
  count: number;
  slug?: string;
  logo_url?: string | null;
  is_featured?: boolean;
}

export interface HeroBannerConfig {
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string | null;
}

export interface PromoOfferConfig {
  title: string;
  subtitle: string;
  badge?: string;
  ctaLabel: string;
  ctaHref: string;
  theme?: 'blue' | 'amber' | 'navy';
}
