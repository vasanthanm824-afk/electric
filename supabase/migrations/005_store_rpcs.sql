-- Phase 2 Atomic Checkout, Stock Locking, GST Invoice & Inventory Adjustment RPCs

create or replace function adjust_product_stock(
  p_product_id uuid,
  p_delta int,
  p_reason text,
  p_actor_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prod products%rowtype;
  v_new_qty int;
begin
  if p_reason is null or length(trim(p_reason)) < 2 then
    raise exception 'Stock adjustment reason is required';
  end if;

  select * into v_prod from products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found';
  end if;

  v_new_qty := v_prod.stock_qty + p_delta;
  if v_new_qty < 0 then
    raise exception 'Insufficient stock for SKU % (current: %, delta: %)', v_prod.sku, v_prod.stock_qty, p_delta;
  end if;

  update products
    set stock_qty = v_new_qty,
        version = version + 1
    where id = p_product_id;

  insert into inventory_movements (product_id, delta, reason, created_by)
    values (p_product_id, p_delta, trim(p_reason), p_actor_id);

  return jsonb_build_object(
    'product_id', p_product_id,
    'previous_qty', v_prod.stock_qty,
    'new_qty', v_new_qty
  );
end;
$$;

create or replace function create_order_atomic(
  p_user_id uuid,
  p_payment_method payment_method,
  p_shipping_address jsonb,
  p_items jsonb,
  p_coupon_code text default null,
  p_customer_type text default 'retail',
  p_gstin text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_biz business_settings%rowtype;
  v_item jsonb;
  v_pid uuid;
  v_qty int;
  v_prod products%rowtype;
  v_unit_price numeric(12,2);
  v_tier_id uuid;
  v_is_wholesale boolean := false;
  v_moq int := 1;
  v_subtotal numeric(12,2) := 0;
  v_taxable numeric(12,2) := 0;
  v_gst_total numeric(12,2) := 0;
  v_cgst numeric(12,2) := 0;
  v_sgst numeric(12,2) := 0;
  v_igst numeric(12,2) := 0;
  v_discount numeric(12,2) := 0;
  v_shipping numeric(12,2) := 0;
  v_total numeric(12,2) := 0;
  v_coupon coupons%rowtype;
  v_delivery_state text;
  v_intra_state boolean := true;
  v_order_id uuid;
  v_order_number text;
  v_invoice_number text;
  v_available int;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  select * into v_biz from business_settings where id = 1 for update;
  if not found then
    raise exception 'Business settings not initialized';
  end if;

  if p_payment_method = 'cod' and not v_biz.cod_enabled then
    raise exception 'Cash on Delivery is currently disabled by administrator';
  end if;

  if p_customer_type = 'wholesale' then
    select status = 'approved', tier_id into v_is_wholesale, v_tier_id
    from wholesale_applications
    where user_id = p_user_id;
    if not coalesce(v_is_wholesale, false) then
      raise exception 'Wholesale pricing requires an approved wholesale account';
    end if;
  end if;

  v_delivery_state := coalesce(trim(p_shipping_address->>'state'), v_biz.state);
  v_intra_state := lower(v_delivery_state) = lower(coalesce(v_biz.state, 'Maharashtra'));

  -- First pass: lock products in deterministic UUID order, verify availability & resolve DB prices
  for v_item in
    select value from jsonb_array_elements(p_items) order by (value->>'product_id')
  loop
    v_pid := (v_item->>'product_id')::uuid;
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Invalid quantity for product %', v_pid;
    end if;

    select * into v_prod from products where id = v_pid for update;
    if not found or not v_prod.is_active or v_prod.status <> 'published' then
      raise exception 'Product % is unavailable', coalesce(v_prod.sku, v_pid::text);
    end if;

    v_available := v_prod.stock_qty - v_prod.reserved_stock;
    if v_available < v_qty then
      raise exception 'Insufficient stock for % (available: %, requested: %)', v_prod.name, v_available, v_qty;
    end if;

    v_unit_price := v_prod.price;
    if v_is_wholesale then
      select wcp.negotiated_price, wcp.min_order_qty into v_unit_price, v_moq
      from wholesale_customer_prices wcp
      where wcp.user_id = p_user_id and wcp.product_id = v_pid;

      if v_unit_price is null and v_tier_id is not null then
        select wp.unit_price, wp.min_order_qty into v_unit_price, v_moq
        from wholesale_prices wp
        where wp.product_id = v_pid and wp.tier_id = v_tier_id;
      end if;

      if v_unit_price is null then
        v_unit_price := v_prod.price;
        v_moq := 1;
      end if;

      if v_qty < coalesce(v_moq, 1) then
        raise exception 'Minimum wholesale quantity for % is %', v_prod.name, v_moq;
      end if;
    end if;

    if v_unit_price is null then
      raise exception 'Product % requires quote pricing', v_prod.name;
    end if;

    v_subtotal := v_subtotal + round(v_unit_price * v_qty, 2);
    -- GST-exclusive or GST-added cleanly: prices in INR are treated as taxable value for B2B/storefront clarity
    v_gst_total := v_gst_total + round((v_unit_price * v_qty) * (coalesce(v_prod.gst_rate, v_biz.default_gst_rate, 18) / 100.0), 2);
  end loop;

  if p_coupon_code is not null and length(trim(p_coupon_code)) > 0 then
    select * into v_coupon from coupons where upper(code) = upper(trim(p_coupon_code)) and is_active = true for update;
    if not found then
      raise exception 'Invalid or inactive coupon code';
    end if;
    if v_coupon.expires_at is not null and v_coupon.expires_at < now() then
      raise exception 'Coupon has expired';
    end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then
      raise exception 'Coupon usage limit reached';
    end if;
    if v_subtotal < v_coupon.min_order_value then
      raise exception 'Minimum order value for coupon is INR %', v_coupon.min_order_value;
    end if;

    if v_coupon.discount_type = 'percent' then
      v_discount := round(v_subtotal * (v_coupon.discount_value / 100.0), 2);
      if v_coupon.max_discount is not null then
        v_discount := least(v_discount, v_coupon.max_discount);
      end if;
    else
      v_discount := least(v_subtotal, v_coupon.discount_value);
    end if;

    update coupons set used_count = used_count + 1 where id = v_coupon.id;
  end if;

  v_taxable := greatest(0, v_subtotal - v_discount);
  if v_subtotal > 0 and v_discount > 0 then
    v_gst_total := round(v_gst_total * (v_taxable / v_subtotal), 2);
  end if;

  if v_intra_state then
    v_cgst := round(v_gst_total / 2.0, 2);
    v_sgst := round(v_gst_total - v_cgst, 2);
  else
    v_igst := v_gst_total;
  end if;

  if v_taxable < v_biz.free_shipping_threshold then
    v_shipping := v_biz.default_shipping_charge;
  end if;

  v_total := round(v_taxable + v_cgst + v_sgst + v_igst + v_shipping, 2);
  v_invoice_number := v_biz.invoice_prefix || v_biz.next_invoice_number;
  update business_settings set next_invoice_number = next_invoice_number + 1 where id = 1;

  insert into orders (
    user_id, status, payment_method, payment_status,
    subtotal, discount, shipping, total,
    shipping_address, customer_type, gstin, delivery_state,
    subtotal_taxable, cgst_amount, sgst_amount, igst_amount,
    coupon_code, invoice_number
  ) values (
    p_user_id,
    case when p_payment_method = 'cod' then 'confirmed'::order_status else 'pending'::order_status end,
    p_payment_method,
    case when p_payment_method = 'cod' then 'cod_pending'::payment_status else 'pending'::payment_status end,
    v_subtotal, v_discount, v_shipping, v_total,
    p_shipping_address, case when v_is_wholesale then 'wholesale' else 'retail' end,
    nullif(trim(coalesce(p_gstin,'')), ''), v_delivery_state,
    v_taxable, v_cgst, v_sgst, v_igst,
    nullif(upper(trim(coalesce(p_coupon_code,''))), ''), v_invoice_number
  )
  returning id, order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_pid := (v_item->>'product_id')::uuid;
    v_qty := (v_item->>'quantity')::int;
    select * into v_prod from products where id = v_pid;

    v_unit_price := v_prod.price;
    if v_is_wholesale then
      select coalesce(
        (select wcp.negotiated_price from wholesale_customer_prices wcp where wcp.user_id = p_user_id and wcp.product_id = v_pid),
        (select wp.unit_price from wholesale_prices wp where wp.product_id = v_pid and wp.tier_id = v_tier_id),
        v_prod.price
      ) into v_unit_price;
    end if;

    insert into order_items (order_id, product_id, sku, name, unit_price, quantity, line_total)
    values (v_order_id, v_pid, v_prod.sku, v_prod.name, v_unit_price, v_qty, round(v_unit_price * v_qty, 2));

    if p_payment_method = 'cod' then
      update products set stock_qty = stock_qty - v_qty, popularity = popularity + v_qty where id = v_pid;
      insert into inventory_movements (product_id, delta, reason, order_id, created_by)
      values (v_pid, -v_qty, 'order_cod', v_order_id, p_user_id);
    else
      update products set reserved_stock = reserved_stock + v_qty where id = v_pid;
    end if;
  end loop;

  insert into order_events (order_id, status, note)
  values (
    v_order_id,
    case when p_payment_method = 'cod' then 'confirmed'::order_status else 'pending'::order_status end,
    case when p_payment_method = 'cod' then 'COD order confirmed' else 'Awaiting online payment verification' end
  );

  if p_payment_method = 'cod' then
    insert into invoices (invoice_number, order_id, user_id, taxable_value, cgst_amount, sgst_amount, igst_amount, total_amount, snapshot)
    values (
      v_invoice_number, v_order_id, p_user_id, v_taxable, v_cgst, v_sgst, v_igst, v_total,
      jsonb_build_object('business', to_jsonb(v_biz), 'shipping_address', p_shipping_address, 'order_number', v_order_number)
    );
  end if;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'invoice_number', v_invoice_number,
    'total', v_total,
    'subtotal_taxable', v_taxable,
    'cgst_amount', v_cgst,
    'sgst_amount', v_sgst,
    'igst_amount', v_igst,
    'shipping', v_shipping
  );
end;
$$;

create or replace function commit_razorpay_payment(
  p_order_id uuid,
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_raw_payload jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders%rowtype;
  v_oi order_items%rowtype;
  v_biz business_settings%rowtype;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.payment_status = 'paid' then
    return jsonb_build_object('already_paid', true, 'order_id', v_order.id, 'order_number', v_order.order_number);
  end if;

  select * into v_biz from business_settings where id = 1;

  for v_oi in select * from order_items where order_id = p_order_id
  loop
    update products
      set stock_qty = greatest(0, stock_qty - v_oi.quantity),
          reserved_stock = greatest(0, reserved_stock - v_oi.quantity),
          popularity = popularity + v_oi.quantity
      where id = v_oi.product_id;

    insert into inventory_movements (product_id, delta, reason, order_id, created_by)
      values (v_oi.product_id, -v_oi.quantity, 'order_paid', p_order_id, v_order.user_id);
  end loop;

  update orders
    set payment_status = 'paid',
        status = 'confirmed',
        razorpay_order_id = coalesce(p_razorpay_order_id, razorpay_order_id),
        razorpay_payment_id = coalesce(p_razorpay_payment_id, razorpay_payment_id)
    where id = p_order_id;

  insert into payments (order_id, provider, provider_order_id, provider_payment_id, amount, status, raw_payload)
    values (p_order_id, 'razorpay', p_razorpay_order_id, p_razorpay_payment_id, v_order.total, 'paid', p_raw_payload);

  insert into order_events (order_id, status, note)
    values (p_order_id, 'confirmed', 'Razorpay payment verified server-side');

  insert into invoices (invoice_number, order_id, user_id, taxable_value, cgst_amount, sgst_amount, igst_amount, total_amount, snapshot)
    values (
      v_order.invoice_number, v_order.id, v_order.user_id, v_order.subtotal_taxable, v_order.cgst_amount, v_order.sgst_amount, v_order.igst_amount, v_order.total,
      jsonb_build_object('business', to_jsonb(v_biz), 'shipping_address', v_order.shipping_address, 'order_number', v_order.order_number)
    )
    on conflict (order_id) do nothing;

  return jsonb_build_object('already_paid', false, 'order_id', v_order.id, 'order_number', v_order.order_number);
end;
$$;
