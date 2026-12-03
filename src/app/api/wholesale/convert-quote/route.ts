import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSessionContext } from '@/lib/auth/session';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const convertSchema = z.object({
  quotation_id: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    const sessionCtx = await getServerSessionContext();
    if (!sessionCtx.user || !sessionCtx.isApprovedWholesale || !sessionCtx.wholesaleApplication) {
      return NextResponse.json({ error: 'Approved wholesale session required' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = convertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid quotation ID' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: quote, error: qErr } = await supabase
      .from('quotations')
      .select('*, quotation_items(*)')
      .eq('id', parsed.data.quotation_id)
      .eq('user_id', sessionCtx.user.id)
      .maybeSingle();

    if (qErr || !quote) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 });
    }

    if (!['quoted', 'accepted'].includes(quote.status)) {
      return NextResponse.json(
        { error: `Quotation status '${quote.status}' cannot be converted to an order yet.` },
        { status: 400 },
      );
    }

    const qItems = (quote as unknown as {
      quotation_items: Array<{ product_id: string; requested_qty: number }>;
    }).quotation_items;

    const dbClient = hasServiceRoleKey() ? createAdminClient() : supabase;
    const app = sessionCtx.wholesaleApplication;

    const { data: orderData, error: orderErr } = await dbClient.rpc('create_order_atomic', {
      p_user_id: sessionCtx.user.id,
      p_payment_method: 'cod',
      p_shipping_address: {
        full_name: app.contact_name,
        phone: app.phone,
        line1: app.address,
        city: app.city,
        state: app.state,
        pincode: app.pincode,
      },
      p_items: qItems.map((i) => ({ product_id: i.product_id, quantity: i.requested_qty })),
      p_customer_type: 'wholesale',
      p_gstin: app.gstin,
    });

    if (orderErr) {
      return NextResponse.json({ error: orderErr.message }, { status: 400 });
    }

    const orderResult = orderData as { order_id: string; order_number: string };
    await dbClient
      .from('quotations')
      .update({ status: 'converted', converted_order_id: orderResult.order_id })
      .eq('id', quote.id);

    return NextResponse.json({ order: orderResult });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Conversion failed' },
      { status: 500 },
    );
  }
}
