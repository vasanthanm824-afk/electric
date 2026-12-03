import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret || webhookSecret.includes('your-razorpay')) {
      return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 503 });
    }

    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature') ?? '';

    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (expected !== signature) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const event = JSON.parse(rawBody) as {
      event: string;
      payload?: {
        payment?: {
          entity?: {
            id: string;
            order_id: string;
            notes?: { order_id?: string };
          };
        };
      };
    };

    if (event.event === 'payment.captured' && hasServiceRoleKey()) {
      const paymentEntity = event.payload?.payment?.entity;
      const rzpOrderId = paymentEntity?.order_id;
      const rzpPaymentId = paymentEntity?.id;
      if (rzpOrderId && rzpPaymentId) {
        const admin = createAdminClient();
        const { data: orderRow } = await admin
          .from('orders')
          .select('id')
          .eq('razorpay_order_id', rzpOrderId)
          .maybeSingle();
        if (orderRow) {
          await admin.rpc('commit_razorpay_payment', {
            p_order_id: orderRow.id,
            p_razorpay_order_id: rzpOrderId,
            p_razorpay_payment_id: rzpPaymentId,
            p_raw_payload: { verified_via: 'webhook' },
          });
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Webhook processing failed' },
      { status: 500 },
    );
  }
}
