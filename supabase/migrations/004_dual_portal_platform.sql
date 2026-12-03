-- Phase 2 Dual-Portal Enterprise Migration (Strictly Additive, Non-Destructive)
-- Adds: RBAC (5 roles), business_settings, brands, wholesale tiers/applications/pricing,
-- quotations, coupons, homepage_content, product_versions, product_models,
-- GST/invoicing/payments, import jobs, notifications, audit_logs, and trigram FTS.

create extension if not exists pg_trgm;

-- 1. Helper: check approved wholesale status cleanly for RLS
create or replace function is_approved_wholesale() returns boolean
language sql stable security definer set search_path = public as $$
  select false;
$$;

-- 2. Business Settings (single-row config edited in Admin -> Settings, never hardcoded)
create table if not exists business_settings (
  id int primary key default 1 check (id = 1),
  business_name text not null default 'VOLT Electricals',
  tagline text not null default 'Precision Electricals & Industrial Supply',
  domain text not null default '[ADD DOMAIN]',
  phone text not null default '[ADD NUMBER]',
  whatsapp text not null default '[ADD NUMBER]',
  email text not null default '[ADD EMAIL]',
  address text not null default '[ADD ADDRESS]',
  state text not null default 'Maharashtra',
  gstin text not null default '[ADD GST NUMBER]',
  logo_url text,
  cod_enabled boolean not null default true,
  free_shipping_threshold numeric(12,2) not null default 1999,
  default_shipping_charge numeric(12,2) not null default 99,
  default_gst_rate numeric(5,2) not null default 18,
  invoice_prefix text not null default 'VLT-INV-',
  next_invoice_number int not null default 1001,
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles(id)
);

insert into business_settings (id) values (1) on conflict (id) do nothing;

alter table business_settings enable row level security;
create policy biz_read_public on business_settings for select using (true);
create policy biz_admin_write on business_settings for all using (is_admin()) with check (is_admin());

-- 3. Granular 5-Role RBAC & Audit Logs
create table if not exists role_permissions (
  role_key text primary key check (role_key in ('super_admin','admin','inventory_manager','order_manager','staff')),
  label text not null,
  permissions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

insert into role_permissions (role_key, label, permissions) values
  ('super_admin', 'Super Admin', '{"products":true,"photos":true,"inventory":true,"orders":true,"wholesale":true,"customers":true,"pricing":true,"settings":true,"roles":true,"payments_config":true,"delete_permanent":true,"audit":true}'::jsonb),
  ('admin', 'Admin', '{"products":true,"photos":true,"inventory":true,"orders":true,"wholesale":true,"customers":true,"pricing":true,"settings":true,"roles":false,"payments_config":false,"delete_permanent":true,"audit":true}'::jsonb),
  ('inventory_manager', 'Inventory Manager', '{"products":true,"photos":true,"inventory":true,"orders":false,"wholesale":false,"customers":false,"pricing":false,"settings":false,"roles":false,"payments_config":false,"delete_permanent":false,"audit":false}'::jsonb),
  ('order_manager', 'Order Manager', '{"products":false,"photos":false,"inventory":true,"orders":true,"wholesale":true,"customers":true,"pricing":false,"settings":false,"roles":false,"payments_config":false,"delete_permanent":false,"audit":false}'::jsonb),
  ('staff', 'Staff', '{"products":true,"photos":true,"inventory":false,"orders":true,"wholesale":false,"customers":false,"pricing":false,"settings":false,"roles":false,"payments_config":false,"delete_permanent":false,"audit":false}'::jsonb)
on conflict (role_key) do nothing;

create table if not exists user_roles (
  user_id uuid primary key references profiles(id) on delete cascade,
  role_key text not null references role_permissions(role_key),
  is_active boolean not null default true,
  assigned_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table role_permissions enable row level security;
alter table user_roles enable row level security;
create policy rp_admin_read on role_permissions for select using (is_admin());
create policy ur_self_or_admin_read on user_roles for select using (user_id = auth.uid() or is_admin());
create policy ur_admin_write on user_roles for all using (is_admin()) with check (is_admin());

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id) on delete set null,
  actor_email text,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_created on audit_logs(created_at desc);
create index if not exists idx_audit_logs_entity on audit_logs(entity_type, entity_id);

alter table audit_logs enable row level security;
create policy audit_admin_read on audit_logs for select using (is_admin());
create policy audit_admin_insert on audit_logs for insert with check (is_admin());

-- 4. Brands & Category Extensions
create table if not exists brands (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  slug text unique not null,
  logo_url text,
  website_url text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table brands enable row level security;
create policy brands_public_read on brands for select using (is_active or is_admin());
create policy brands_admin_write on brands for all using (is_admin()) with check (is_admin());

alter table categories
  add column if not exists description text,
  add column if not exists is_active boolean not null default true,
  add column if not exists seo_title text,
  add column if not exists seo_description text;

-- 5. Products, Images, Versions, & 3D/AR Models Extensions
alter table products
  add column if not exists short_description text,
  add column if not exists status text not null default 'published' check (status in ('draft','published','archived')),
  add column if not exists is_featured boolean not null default false,
  add column if not exists is_new_arrival boolean not null default false,
  add column if not exists is_best_seller boolean not null default false,
  add column if not exists gst_rate numeric(5,2) not null default 18 check (gst_rate >= 0 and gst_rate <= 28),
  add column if not exists opening_stock int not null default 0,
  add column if not exists reserved_stock int not null default 0,
  add column if not exists dimensions text,
  add column if not exists weight_grams int,
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists related_product_ids uuid[] not null default '{}',
  add column if not exists version int not null default 1,
  add column if not exists model_3d_url text,
  add column if not exists model_usdz_url text,
  add column if not exists ar_enabled boolean not null default false,
  add column if not exists ar_placement text not null default 'floor' check (ar_placement in ('floor','wall','ceiling')),
  add column if not exists ar_scale text not null default 'auto',
  add column if not exists ar_notes text;

create index if not exists idx_products_status on products(status, is_active);
create index if not exists idx_products_flags on products(is_featured, is_new_arrival, is_best_seller);
create index if not exists idx_products_brand_trgm on products using gin (coalesce(brand,'') gin_trgm_ops);
create index if not exists idx_products_sku_trgm on products using gin (sku gin_trgm_ops);

alter table product_images
  add column if not exists variants jsonb not null default '{}'::jsonb,
  add column if not exists is_primary boolean not null default false,
  add column if not exists deleted_at timestamptz;

create table if not exists product_versions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  version_number int not null,
  snapshot jsonb not null,
  changed_by uuid references profiles(id) on delete set null,
  change_summary text,
  created_at timestamptz not null default now()
);
create index if not exists idx_product_versions_pid on product_versions(product_id, version_number desc);

alter table product_versions enable row level security;
create policy pv_admin_all on product_versions for all using (is_admin()) with check (is_admin());

create table if not exists product_models (
  id uuid primary key default gen_random_uuid(),
  product_id uuid unique not null references products(id) on delete cascade,
  glb_url text,
  usdz_url text,
  glb_size_bytes bigint,
  usdz_size_bytes bigint,
  placement text not null default 'floor' check (placement in ('floor','wall','ceiling')),
  scale text not null default 'auto',
  dimensions text,
  ar_enabled boolean not null default false,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);

alter table product_models enable row level security;
create policy pm_public_read on product_models for select using (true);
create policy pm_admin_write on product_models for all using (is_admin()) with check (is_admin());

-- 6. Wholesale Tiers, Applications, Pricing (Strictly Server/Approved Only) & Quotations
create table if not exists wholesale_tiers (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  discount_percent numeric(5,2) not null default 10 check (discount_percent >= 0 and discount_percent <= 80),
  default_moq int not null default 10 check (default_moq >= 1),
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

insert into wholesale_tiers (slug, name, discount_percent, default_moq, description, sort_order) values
  ('standard', 'Standard Wholesale', 10, 10, 'Approved trade buyers & electrical contractors', 0),
  ('dealer', 'Authorized Dealer', 15, 25, 'Retail electrical dealers & panel builders', 1),
  ('distributor', 'Regional Distributor', 22, 50, 'High-volume bulk distributors', 2)
on conflict (slug) do nothing;

create table if not exists wholesale_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references profiles(id) on delete cascade,
  business_name text not null,
  gstin text not null,
  address text not null,
  city text not null,
  state text not null,
  pincode text not null,
  contact_name text not null,
  phone text not null,
  email text not null,
  notes text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  tier_id uuid references wholesale_tiers(id),
  rejection_reason text,
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Update is_approved_wholesale now that wholesale_applications exists
create or replace function is_approved_wholesale() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from wholesale_applications
    where user_id = auth.uid() and status = 'approved'
  );
$$;

create table if not exists wholesale_prices (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  tier_id uuid not null references wholesale_tiers(id) on delete cascade,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  min_order_qty int not null default 10 check (min_order_qty >= 1),
  unique (product_id, tier_id)
);

create table if not exists wholesale_customer_prices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  negotiated_price numeric(12,2) not null check (negotiated_price >= 0),
  min_order_qty int not null default 1 check (min_order_qty >= 1),
  unique (user_id, product_id)
);

alter table wholesale_tiers enable row level security;
alter table wholesale_applications enable row level security;
alter table wholesale_prices enable row level security;
alter table wholesale_customer_prices enable row level security;

create policy wt_read_auth_or_admin on wholesale_tiers for select using (is_approved_wholesale() or is_admin());
create policy wt_admin_write on wholesale_tiers for all using (is_admin()) with check (is_admin());

create policy wa_own_read on wholesale_applications for select using (user_id = auth.uid() or is_admin());
create policy wa_own_insert on wholesale_applications for insert with check (user_id = auth.uid());
create policy wa_admin_all on wholesale_applications for all using (is_admin()) with check (is_admin());

-- Strict isolation: retail/anonymous can NEVER read wholesale_prices or negotiated overrides
create policy wp_approved_or_admin on wholesale_prices for select using (is_approved_wholesale() or is_admin());
create policy wp_admin_write on wholesale_prices for all using (is_admin()) with check (is_admin());

create policy wcp_own_or_admin on wholesale_customer_prices for select using ((user_id = auth.uid() and is_approved_wholesale()) or is_admin());
create policy wcp_admin_write on wholesale_customer_prices for all using (is_admin()) with check (is_admin());

create sequence if not exists quote_number_seq start 5001;
create table if not exists quotations (
  id uuid primary key default gen_random_uuid(),
  quote_number text unique not null default ('VLT-Q-' || nextval('quote_number_seq')),
  user_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'requested' check (status in ('requested','quoted','accepted','rejected','expired','converted')),
  subtotal numeric(12,2) not null default 0,
  tax_amount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  valid_until timestamptz,
  customer_notes text,
  admin_notes text,
  converted_order_id uuid references orders(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references quotations(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  sku text not null,
  product_name text not null,
  requested_qty int not null check (requested_qty >= 1),
  quoted_unit_price numeric(12,2),
  line_total numeric(12,2)
);

alter table quotations enable row level security;
alter table quotation_items enable row level security;
create policy q_own_or_admin on quotations for select using (user_id = auth.uid() or is_admin());
create policy q_own_insert on quotations for insert with check (user_id = auth.uid() and is_approved_wholesale());
create policy q_admin_write on quotations for all using (is_admin()) with check (is_admin());
create policy qi_own_or_admin on quotation_items for select
  using (exists (select 1 from quotations q where q.id = quotation_id and (q.user_id = auth.uid() or is_admin())));
create policy qi_own_insert on quotation_items for insert
  with check (exists (select 1 from quotations q where q.id = quotation_id and q.user_id = auth.uid() and is_approved_wholesale()));
create policy qi_admin_write on quotation_items for all using (is_admin()) with check (is_admin());

-- 7. Coupons, Homepage CMS, Orders GST/Invoice/Payments, Imports, Newsletter
create table if not exists coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  min_order_value numeric(12,2) not null default 0,
  max_discount numeric(12,2),
  scope text not null default 'all' check (scope in ('all','retail','wholesale')),
  usage_limit int,
  used_count int not null default 0,
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table coupons enable row level security;
create policy coupons_admin_all on coupons for all using (is_admin()) with check (is_admin());
create policy coupons_auth_read on coupons for select using (is_active and auth.uid() is not null);

create table if not exists homepage_content (
  id int primary key default 1 check (id = 1),
  announcement_text text not null default 'Pan-India GST invoicing & bulk trade supply — configure announcements in Admin',
  announcement_active boolean not null default true,
  hero_banners jsonb not null default '[{"title":"Precision Electricals & Industrial Supply","subtitle":"200+ electrical SKUs across 20 categories with verified manufacturer specs and live inventory.","ctaLabel":"Explore Catalog","ctaHref":"/products","imageUrl":null}]'::jsonb,
  promo_offers jsonb not null default '[]'::jsonb,
  why_shop_with_us jsonb not null default '[{"title":"GST Compliant Billing","description":"Automated CGST, SGST & IGST tax invoices for retail and business buyers."},{"title":"Wholesale Trade Pricing","description":"Approved contractors & dealers unlock tiered MOQ rates and PDF quotations."},{"title":"Verified Inventory","description":"Stock levels checked in real time at checkout to prevent overselling."}]'::jsonb,
  section_order jsonb not null default '["hero","categories","featured","bestsellers","new_arrivals","brands","wholesale_banner","offers","why_us","testimonials","whatsapp","newsletter"]'::jsonb,
  updated_at timestamptz not null default now()
);
insert into homepage_content (id) values (1) on conflict (id) do nothing;
alter table homepage_content enable row level security;
create policy hp_public_read on homepage_content for select using (true);
create policy hp_admin_write on homepage_content for all using (is_admin()) with check (is_admin());

alter table orders
  add column if not exists customer_type text not null default 'retail' check (customer_type in ('retail','wholesale')),
  add column if not exists gstin text,
  add column if not exists delivery_state text,
  add column if not exists subtotal_taxable numeric(12,2) not null default 0,
  add column if not exists cgst_amount numeric(12,2) not null default 0,
  add column if not exists sgst_amount numeric(12,2) not null default 0,
  add column if not exists igst_amount numeric(12,2) not null default 0,
  add column if not exists coupon_code text,
  add column if not exists tracking_number text,
  add column if not exists courier_name text,
  add column if not exists internal_notes text,
  add column if not exists invoice_number text unique;

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  provider text not null,
  provider_order_id text,
  provider_payment_id text,
  amount numeric(12,2) not null,
  currency text not null default 'INR',
  status text not null,
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique not null,
  order_id uuid unique not null references orders(id) on delete cascade,
  user_id uuid not null references profiles(id),
  taxable_value numeric(12,2) not null,
  cgst_amount numeric(12,2) not null default 0,
  sgst_amount numeric(12,2) not null default 0,
  igst_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null,
  snapshot jsonb not null,
  issued_at timestamptz not null default now()
);

alter table payments enable row level security;
alter table invoices enable row level security;
create policy pay_read on payments for select using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));
create policy pay_admin on payments for all using (is_admin()) with check (is_admin());
create policy inv_read_own on invoices for select using (user_id = auth.uid() or is_admin());
create policy inv_admin on invoices for all using (is_admin()) with check (is_admin());

create table if not exists import_jobs (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  total_rows int not null default 0,
  inserted_count int not null default 0,
  updated_count int not null default 0,
  skipped_count int not null default 0,
  error_count int not null default 0,
  status text not null default 'completed',
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists import_errors (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references import_jobs(id) on delete cascade,
  row_number int not null,
  sku text,
  error_message text not null
);

alter table import_jobs enable row level security;
alter table import_errors enable row level security;
create policy ij_admin on import_jobs for all using (is_admin()) with check (is_admin());
create policy ie_admin on import_errors for all using (is_admin()) with check (is_admin());

create table if not exists newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  created_at timestamptz not null default now()
);
alter table newsletter_subscribers enable row level security;
create policy nl_insert_public on newsletter_subscribers for insert with check (true);
create policy nl_admin_read on newsletter_subscribers for select using (is_admin());

-- 8. Storage buckets for 3D models & Admin website assets
insert into storage.buckets (id, name, public) values ('product-models','product-models', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('site-assets','site-assets', true) on conflict do nothing;

create policy "product models public read" on storage.objects for select using (bucket_id = 'product-models');
create policy "product models admin write" on storage.objects for all
  using (bucket_id = 'product-models' and is_admin()) with check (bucket_id = 'product-models' and is_admin());

create policy "site assets public read" on storage.objects for select using (bucket_id = 'site-assets');
create policy "site assets admin write" on storage.objects for all
  using (bucket_id = 'site-assets' and is_admin()) with check (bucket_id = 'site-assets' and is_admin());
