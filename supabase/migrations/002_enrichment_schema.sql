-- Phase 4 & 8/9: Product brand & image enrichment columns + enrichment audit log.
-- Strictly additive migration preserving all existing products, SKUs, IDs, and RLS.

alter table products
  add column if not exists manufacturer text,
  add column if not exists subcategory text,
  add column if not exists warranty_info text,
  add column if not exists brand_verification_status text not null default 'verification_required'
    check (brand_verification_status in ('verified', 'verification_required', 'unverified')),
  add column if not exists image_verification_status text not null default 'manual_review'
    check (image_verification_status in ('verified', 'manual_review', 'missing')),
  add column if not exists image_usage_status text not null default 'placeholder_pending_authorization',
  add column if not exists image_source_url text;

create index if not exists idx_products_brand on products(brand);
create index if not exists idx_products_brand_status on products(brand_verification_status);
create index if not exists idx_products_image_status on products(image_verification_status);

alter table product_images
  add column if not exists source_url text,
  add column if not exists verification_status text not null default 'manual_review'
    check (verification_status in ('verified', 'manual_review', 'rejected')),
  add column if not exists usage_status text not null default 'authorized_upload';

create table if not exists enrichment_logs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references products(id) on delete cascade,
  sku text not null,
  detected_brand text,
  brand_status text not null,
  image_status text not null,
  image_source_url text,
  notes text,
  batch_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_enrichment_logs_sku on enrichment_logs(sku, created_at desc);

alter table enrichment_logs enable row level security;

create policy enrichment_logs_admin on enrichment_logs
  for all using (is_admin()) with check (is_admin());
