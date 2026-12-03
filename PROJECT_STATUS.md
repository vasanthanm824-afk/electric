# VOLT Dual-Portal Electrical E-Commerce — Project Status

**Last Updated:** 2026-12-03
**Stack:** Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS, Zod, TanStack Table, `<model-viewer>` 3D/AR, Supabase (PostgreSQL, Auth, Storage, RLS), Razorpay, Resend.

## Completed Features

### Database & Catalog
- [x] Core schema & Phase 2 additive migrations (`001_schema.sql` through `004_dual_portal_platform.sql`) active in Supabase (`codovucbwaooogdeoddw.supabase.co`)
- [x] `200` electrical products (`ELEC-0001`–`ELEC-0200`) across `20` categories with verified manufacturer brands and `200` local reference product photos (`public/product-photos/`)
- [x] `005_store_rpcs.sql` authored for atomic stock locking (`create_order_atomic`, `adjust_product_stock`, `commit_razorpay_payment`) — **apply in Supabase SQL Editor**

### Client Portal (`/`, `/products`, `/product/[slug]`, `/cart`, `/checkout`, `/account`, `/wholesale`)
- [x] Complete VOLT storefront UI matching the midnight navy, crisp white, and electric orange design direction
- [x] Top announcement/utility bar, search bar with live suggestions, 20-category mega dropdown, hero banner with real electrical showcase, category strip, 3 promo banners, 5-column Best Sellers grid, Featured gear, Top Brands strip, service benefits bar, newsletter subscription (`POST /api/newsletter`), and detailed footer + mobile bottom nav
- [x] Full catalog browser (`/products`) with search, category, multi-brand, price range, availability, deals filters, sorting, pagination, Quick View modal, and 4-item Compare drawer
- [x] Product detail page (`/product/[slug]`) with multi-photo gallery, specifications, HSN/GST metadata, server-only approved wholesale pricing isolation, WhatsApp enquiry, lazy-loaded 3D/AR `<model-viewer>`, customer reviews, and related items
- [x] Cart & Checkout (`/cart`, `/checkout`) with guest cart merge on login, server-side price/coupon/GST (`CGST`/`SGST`/`IGST`) quote API (`/api/checkout/quote`), atomic order creation (`/api/checkout/create-order`), Razorpay signature verification (`/api/checkout/verify`) & webhook (`/api/webhooks/razorpay`), and printable GST Tax Invoice (`/account/orders/[id]/invoice`)
- [x] Wholesale B2B Portal (`/wholesale`) with application workflow, status tracking, tier/negotiated pricing, CSV/XLSX bulk upload, RFQ submission, and 1-click quote-to-order conversion

### Admin Portal (`/admin`)
- [x] Server-side RBAC layout & API guards (`requireAdminPermission`) with 5 roles (`super_admin`, `admin`, `inventory_manager`, `order_manager`, `staff`), light/dark theme toggle, and audit logging
- [x] Dashboard KPIs (`/admin`), TanStack Table Products list (`/admin/products`), Full Product Editor (`/admin/products/[id]`) with optimistic concurrency & version history restore, Dedicated Photo Manager (`/admin/images`) with WebP multi-size optimization (`sharp`), EXIF stripping, camera capture & bulk SKU matching
- [x] Categories, Brands, Homepage CMS, Inventory adjustments, Orders & tracking, Wholesale approvals, Quotations, Customers, Coupons, CSV/XLSX Import/Export (`/admin/import-export`), Business/GST/Shipping/COD Settings, Roles, and Audit Logs
- [x] SEO `robots.txt` (disallowing `/admin` and `/account`) and dynamic `sitemap.xml`

## Verification Results (Observed 2026-12-03)
- `npm run typecheck` (`tsc --noEmit`): **Passed (0 errors)**
- `npm test` (`vitest run`): **Passed (6/6 tests in `src/lib/pricing.test.ts`)**
- `npm run lint` (`next lint`): **Passed (0 warnings, 0 errors)**
- `npm run build` (`next build`): **Passed (all 46 routes compiled)**
- Live server smoke probe (`next start -p 3010/3011`):
  - `/` (`200`), `/products` (`200`), `/product/fr-pvc-insulated-copper-house-wire-1-0-sq-mm` (`200`, no wholesale leakage), `/wholesale` (`200`), `/cart` (`200`), `/track-order` (`200`), `/contact` (`200`), `/help` (`200`), `/robots.txt` (`200`)
  - `/admin` unauthenticated (`307` redirect to `/login?next=%2Fadmin`), `/api/admin/products` unauthenticated (`403`)
  - `/api/checkout/quote` (`200`, server-verified INR + CGST/SGST calculation)

## Required Actions / External Credentials Before Live Production
1. **Run `supabase/migrations/005_store_rpcs.sql`** in your Supabase SQL Editor (`codovucbwaooogdeoddw`) so `create_order_atomic`, `adjust_product_stock`, and `commit_razorpay_payment` RPCs are active.
2. **Add `SUPABASE_SERVICE_ROLE_KEY`** to `.env.local` (server-only) and run `npm run bootstrap:admin -- <your-email>` after signing up to grant Super Admin access.
3. **Razorpay Keys (`NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`)**: add test-mode keys to `.env.local` for live Razorpay payments (COD works once `005_store_rpcs.sql` is applied).
4. **Resend Keys (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`)**: optional transactional email credentials.
5. **Business Details**: update shop name, domain, phone, WhatsApp, email, address, GSTIN, and logo in **Admin → Settings**.
