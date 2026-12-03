-- Phase 1: core schema, RLS, storage. Run in Supabase SQL editor or `supabase db push`.
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create type user_role as enum ('customer','admin');
create type order_status as enum ('pending','confirmed','packed','shipped','out_for_delivery','delivered','cancelled','refunded');
create type payment_method as enum ('razorpay','upi','card','cod');
create type payment_status as enum ('pending','paid','failed','refunded','cod_pending');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text,
  role user_role not null default 'customer',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  full_name text not null, phone text not null,
  line1 text not null, line2 text, city text not null, state text not null,
  pincode text not null check (pincode ~ '^[0-9]{6}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index on addresses(user_id);

create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null, name text unique not null,
  image_url text, sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  category_id uuid not null references categories(id) on update cascade,
  name text not null, slug text unique not null,
  description text,
  specifications jsonb not null default '{}'::jsonb,
  unit text, brand text, model_number text, hsn_code text,
  mrp numeric(12,2) check (mrp >= 0),            -- list price; null = not yet priced
  price numeric(12,2) check (price >= 0),        -- selling price
  purchase_price numeric(12,2) check (purchase_price >= 0),
  stock_qty int not null default 0 check (stock_qty >= 0),
  low_stock_threshold int not null default 5,
  is_active boolean not null default true,
  is_demo_data boolean not null default false,   -- true => price/stock are TEST values, UI shows badge
  popularity int not null default 0,
  rating_avg numeric(3,2) not null default 0, rating_count int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (price is null or mrp is null or price <= mrp)
);
create index on products(category_id);
create index on products(price);
create index on products(popularity desc);
create index products_name_trgm on products using gin (name gin_trgm_ops);

create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  url text not null, storage_path text, alt text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on product_images(product_id, sort_order);

create table carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);
create table cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references carts(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  quantity int not null check (quantity between 1 and 100),
  unique (cart_id, product_id)
);

create table wishlist_items (
  user_id uuid not null references profiles(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create sequence order_number_seq start 1001;
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null default ('VLT-' || nextval('order_number_seq')),
  user_id uuid not null references profiles(id),
  status order_status not null default 'pending',
  payment_method payment_method not null,
  payment_status payment_status not null default 'pending',
  subtotal numeric(12,2) not null, discount numeric(12,2) not null default 0,
  shipping numeric(12,2) not null default 0, total numeric(12,2) not null,
  shipping_address jsonb not null,               -- snapshot
  razorpay_order_id text unique, razorpay_payment_id text unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on orders(user_id, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  sku text not null, name text not null,         -- snapshots
  unit_price numeric(12,2) not null, quantity int not null check (quantity > 0),
  line_total numeric(12,2) not null
);
create index on order_items(order_id);

create table order_events (                      -- order tracking timeline
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  status order_status not null, note text,
  created_at timestamptz not null default now()
);
create index on order_events(order_id, created_at);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  title text, body text,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create table inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  delta int not null, reason text not null,       -- 'opening','order','restock','adjustment','cancel'
  order_id uuid references orders(id), created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index on inventory_movements(product_id, created_at desc);

-- ---------- helpers & triggers ----------
create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create function touch_updated_at() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
create trigger t_products_upd before update on products for each row execute function touch_updated_at();
create trigger t_orders_upd before update on orders for each row execute function touch_updated_at();
create trigger t_profiles_upd before update on profiles for each row execute function touch_updated_at();

create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as
$$ begin
  insert into profiles(id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  insert into carts(user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create function block_role_escalation() returns trigger language plpgsql security definer set search_path = public as
$$ begin
  if new.role is distinct from old.role and not is_admin() and auth.uid() is not null then
    raise exception 'role can only be changed by an admin';
  end if;
  return new;
end $$;
create trigger t_profiles_role before update on profiles for each row execute function block_role_escalation();

create function refresh_product_rating() returns trigger language plpgsql security definer set search_path = public as
$$ declare pid uuid := coalesce(new.product_id, old.product_id); begin
  update products p set
    rating_avg = coalesce((select round(avg(rating)::numeric,2) from reviews where product_id = pid),0),
    rating_count = (select count(*) from reviews where product_id = pid)
  where p.id = pid;
  return null;
end $$;
create trigger t_reviews_rating after insert or update or delete on reviews for each row execute function refresh_product_rating();

-- ---------- Row Level Security ----------
alter table profiles enable row level security;
alter table addresses enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table product_images enable row level security;
alter table carts enable row level security;
alter table cart_items enable row level security;
alter table wishlist_items enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_events enable row level security;
alter table reviews enable row level security;
alter table inventory_movements enable row level security;

create policy profiles_self_read on profiles for select using (id = auth.uid() or is_admin());
create policy profiles_self_update on profiles for update using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());

create policy addr_own on addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy cat_read on categories for select using (true);
create policy cat_admin on categories for all using (is_admin()) with check (is_admin());

create policy prod_read on products for select using (is_active or is_admin());
create policy prod_admin on products for all using (is_admin()) with check (is_admin());

create policy img_read on product_images for select using (true);
create policy img_admin on product_images for all using (is_admin()) with check (is_admin());

create policy cart_own on carts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy cartitem_own on cart_items for all
  using (exists (select 1 from carts c where c.id = cart_id and c.user_id = auth.uid()))
  with check (exists (select 1 from carts c where c.id = cart_id and c.user_id = auth.uid()));

create policy wish_own on wishlist_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Orders/payments are written ONLY by server-side functions (service role); clients can read, admins can update status.
create policy orders_read on orders for select using (user_id = auth.uid() or is_admin());
create policy orders_admin_update on orders for update using (is_admin()) with check (is_admin());
create policy oitems_read on order_items for select
  using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));
create policy oevents_read on order_events for select
  using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));
create policy oevents_admin_insert on order_events for insert with check (is_admin());

create policy rev_read on reviews for select using (true);
create policy rev_insert on reviews for insert with check (user_id = auth.uid());
create policy rev_update on reviews for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy rev_delete on reviews for delete using (user_id = auth.uid() or is_admin());

create policy inv_admin on inventory_movements for all using (is_admin()) with check (is_admin());

-- ---------- Storage ----------
insert into storage.buckets (id, name, public) values ('product-images','product-images', true) on conflict do nothing;
create policy "product images public read" on storage.objects for select using (bucket_id = 'product-images');
create policy "product images admin write" on storage.objects for all
  using (bucket_id = 'product-images' and is_admin()) with check (bucket_id = 'product-images' and is_admin());
