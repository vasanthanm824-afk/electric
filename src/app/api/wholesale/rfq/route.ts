import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSessionContext } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

const rfqSchema = z.object({
  customer_notes: z.string().trim().max(2000).optional().nullable(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        quantity: z.number().int().min(1).max(100000),
      }),
    )
    .min(1, 'Add at least one SKU to your quote request'),
});

export async function POST(request: Request) {
  try {
    const sessionCtx = await getServerSessionContext();
    if (!sessionCtx.user || !sessionCtx.isApprovedWholesale) {
      return NextResponse.json(
        { error: 'An approved wholesale account is required to request quotations.' },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = rfqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid quote request' },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const pids = parsed.data.items.map((i) => i.product_id);
    const { data: prods, error: prodErr } = await supabase
      .from('products')
      .select('id, sku, name, price')
      .in('id', pids)
      .eq('status', 'published');

    if (prodErr) {
      return NextResponse.json({ error: prodErr.message }, { status: 400 });
    }

    const prodMap = new Map((prods ?? []).map((p) => [p.id, p]));
    const { data: quote, error: qErr } = await supabase
      .from('quotations')
      .insert({
        user_id: sessionCtx.user.id,
        status: 'requested',
        customer_notes: parsed.data.customer_notes || null,
      })
      .select('*')
      .single();

    if (qErr || !quote) {
      return NextResponse.json({ error: qErr?.message ?? 'Could not create quotation' }, { status: 400 });
    }

    const itemsPayload = parsed.data.items
      .map((item) => {
        const p = prodMap.get(item.product_id);
        if (!p) return null;
        return {
          quotation_id: quote.id,
          product_id: p.id,
          sku: p.sku,
          product_name: p.name,
          requested_qty: item.quantity,
          quoted_unit_price: null,
          line_total: null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const { error: qiErr } = await supabase.from('quotation_items').insert(itemsPayload);
    if (qiErr) {
      return NextResponse.json({ error: qiErr.message }, { status: 400 });
    }

    return NextResponse.json({ quotation: quote });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to submit RFQ' },
      { status: 500 },
    );
  }
}
