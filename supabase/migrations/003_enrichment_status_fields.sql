-- Phase 5: Additional enrichment tracking fields preserving all existing products.
alter table products
  add column if not exists brand_source_url text,
  add column if not exists enrichment_status text not null default 'needs_manual_review'
    check (enrichment_status in ('pending', 'in_progress', 'needs_manual_review', 'complete', 'failed')),
  add column if not exists verification_notes text;

create index if not exists idx_products_enrichment_status on products(enrichment_status);
