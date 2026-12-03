import Razorpay from 'razorpay';
import { NextResponse } from 'next/server';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { checkoutSchema } from '@/lib/validation/schemas';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to place an order.' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid checkout details' },
        { status: 400 },
      );
    }

    if (parsed.data.payment_method === 'razorpay') {
      const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keyId || !keySecret || keyId.includes('xxxx') || keySecret.includes('your-razorpay')) {
        return NextResponse.json(
          {
            error:
              'Razorpay credentials are not configured on the server yet. Add NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET or choose Cash on Delivery if enabled.',
          },
          { status: 503 },
        );
      }
    }

    const dbClient = hasServiceRoleKey() ? createAdminClient() : supabase;

    const { data: rpcData, error: rpcError } = await dbClient.rpc('create_order_atomic', {
      p_user_id: user.id,
      p_payment_method: parsed.data.payment_method,
      p_shipping_address: parsed.data.shipping_address,
      p_items: parsed.data.items,
      p_coupon_code: parsed.data.coupon_code || null,
      p_customer_type: parsed.data.customer_type,
      p_gstin: parsed.data.gstin || null,
    });

    if (rpcError) {
      return NextResponse.json({ error: rpcError.message }, { status: 400 });
    }

    const orderResult = rpcData as {
      order_id: string;
      order_number: string;
      invoice_number: string;
      total: number;
    };

    // Clear user's persistent cart for confirmed COD immediately; Razorpay clears on payment verify
    if (parsed.data.payment_method === 'cod') {
      const { data: cartRow } = await supabase
        .from('carts')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (cartRow) {
        await supabase.from('cart_items').delete().eq('cart_id', cartRow.id);
      }
      return NextResponse.json({
        mode: 'cod',
        orderId: orderResult.order_id,
        orderNumber: orderResult.order_number,
        invoiceNumber: orderResult.invoice_number,
        total: orderResult.total,
      });
    }

    // Create Razorpay Order server-side
    const razorpay = new Razorpay({
      key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const rzpOrder = await razorpay.orders.create({
      amount: Math.round(Number(orderResult.total) * 100),
      currency: 'INR',
      receipt: orderResult.order_number,
      notes: {
        order_id: orderResult.order_id,
        user_id: user.id,
      },
    });

    await dbClient
      .from('orders')
      .update({ razorpay_order_id: rzpOrder.id })
      .eq('id', orderResult.order_id);

    return NextResponse.json({
      mode: 'razorpay',
      orderId: orderResult.order_id,
      orderNumber: orderResult.order_number,
      razorpayOrderId: rzpOrder.id,
      amountPaise: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Checkout failed' },
      { status: 500 },
    );
  }
}
