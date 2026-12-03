import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSessionContext } from '@/lib/auth/session';
import { calculateOrderTotals } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/server';

const quotePreviewSchema = z.object({
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        quantity: z.number().int().min(1).max(10000),
      }),
    )
    .min(1),
  delivery_state: z.string().trim().min(2).default('Maharashtra'),
  coupon_code: z.string().trim().optional().nullable(),
  customer_type: z.enum(['retail', 'wholesale']).default('retail'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = quotePreviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid cart payload' },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const sessionCtx = await getServerSessionContext();

    const productIds = parsed.data.items.map((i) => i.product_id);
    const [productsRes, bizRes] = await Promise.all([
      supabase
        .from('products')
        .select('id, sku, name, price, gst_rate, stock_qty, reserved_stock, is_active, status')
        .in('id', productIds)
        .eq('is_active', true)
        .eq('status', 'published'),
      supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (productsRes.error) {
      return NextResponse.json({ error: productsRes.error.message }, { status: 500 });
    }

    const biz = bizRes.data;
    const prodMap = new Map((productsRes.data ?? []).map((p) => [p.id, p]));

    const isWholesale =
      parsed.data.customer_type === 'wholesale' && sessionCtx.isApprovedWholesale && Boolean(sessionCtx.user);

    const lineInputs = [];
    const warnings: string[] = [];

    for (const reqItem of parsed.data.items) {
      const prod = prodMap.get(reqItem.product_id);
      if (!prod) {
        return NextResponse.json({ error: 'One or more products are unavailable.' }, { status: 400 });
      }
      const available = prod.stock_qty - (prod.reserved_stock ?? 0);
      if (available < reqItem.quantity) {
        warnings.push(`${prod.name}: only ${Math.max(0, available)} left in stock.`);
      }

      let unitPrice = prod.price;
      if (isWholesale && sessionCtx.user) {
        const { data: custPrice } = await supabase
          .from('wholesale_customer_prices')
          .select('negotiated_price')
          .eq('user_id', sessionCtx.user.id)
          .eq('product_id', prod.id)
          .maybeSingle();
        if (custPrice) {
          unitPrice = Number(custPrice.negotiated_price);
        } else if (sessionCtx.wholesaleApplication?.tier_id) {
          const { data: tierPrice } = await supabase
            .from('wholesale_prices')
            .select('unit_price')
            .eq('product_id', prod.id)
            .eq('tier_id', sessionCtx.wholesaleApplication.tier_id)
            .maybeSingle();
          if (tierPrice) unitPrice = Number(tierPrice.unit_price);
          else if (prod.price !== null && sessionCtx.wholesaleTier) {
            unitPrice =
              Math.round(
                prod.price * (1 - Number(sessionCtx.wholesaleTier.discount_percent) / 100) * 100,
              ) / 100;
          }
        }
      }

      if (unitPrice === null) {
        return NextResponse.json(
          { error: `${prod.name} is priced on request and requires a quotation.` },
          { status: 400 },
        );
      }

      lineInputs.push({
        unitPrice: Number(unitPrice),
        quantity: reqItem.quantity,
        gstRate: Number(prod.gst_rate ?? biz?.default_gst_rate ?? 18),
      });
    }

    const preliminarySubtotal = lineInputs.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    let discount = 0;
    let couponError: string | null = null;

    if (parsed.data.coupon_code && parsed.data.coupon_code.trim()) {
      const code = parsed.data.coupon_code.trim().toUpperCase();
      const { data: coupon } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', code)
        .eq('is_active', true)
        .maybeSingle();

      if (!coupon) {
        couponError = 'Invalid or inactive coupon code';
      } else if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        couponError = 'Coupon has expired';
      } else if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
        couponError = 'Coupon usage limit reached';
      } else if (preliminarySubtotal < Number(coupon.min_order_value)) {
        couponError = `Minimum order value for ${code} is ₹${coupon.min_order_value}`;
      } else {
        if (coupon.discount_type === 'percent') {
          discount = Math.round(preliminarySubtotal * (Number(coupon.discount_value) / 100) * 100) / 100;
          if (coupon.max_discount !== null) {
            discount = Math.min(discount, Number(coupon.max_discount));
          }
        } else {
          discount = Math.min(preliminarySubtotal, Number(coupon.discount_value));
        }
      }
    }

    const summary = calculateOrderTotals({
      items: lineInputs,
      discount,
      businessState: biz?.state ?? 'Maharashtra',
      deliveryState: parsed.data.delivery_state,
      freeShippingThreshold: Number(biz?.free_shipping_threshold ?? 1999),
      defaultShippingCharge: Number(biz?.default_shipping_charge ?? 99),
      defaultGstRate: Number(biz?.default_gst_rate ?? 18),
    });

    return NextResponse.json({
      summary,
      cod_enabled: biz?.cod_enabled ?? true,
      couponError,
      warnings,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to calculate order totals' },
      { status: 500 },
    );
  }
}
