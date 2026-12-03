import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const verifySchema = z.object({
  order_id: z.string().uuid(),
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(10),
});

export async function POST(request: Request) {
  try {
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret || secret.includes('your-razorpay')) {
      return NextResponse.json(
        { error: 'RAZORPAY_KEY_SECRET is not configured on the server.' },
        { status: 503 },
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid payment verification payload' }, { status: 400 });
    }

    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`${parsed.data.razorpay_order_id}|${parsed.data.razorpay_payment_id}`)
      .digest('hex');

    if (expectedSig !== parsed.data.razorpay_signature) {
      return NextResponse.json({ error: 'Payment signature verification failed.' }, { status: 400 });
    }

    const dbClient = hasServiceRoleKey() ? createAdminClient() : supabase;
    const { data, error } = await dbClient.rpc('commit_razorpay_payment', {
      p_order_id: parsed.data.order_id,
      p_razorpay_order_id: parsed.data.razorpay_order_id,
      p_razorpay_payment_id: parsed.data.razorpay_payment_id,
      p_raw_payload: { verified_via: 'client_callback' },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const { data: cartRow } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (cartRow) {
      await supabase.from('cart_items').delete().eq('cart_id', cartRow.id);
    }

    return NextResponse.json({ verified: true, result: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Verification error' },
      { status: 500 },
    );
  }
}
