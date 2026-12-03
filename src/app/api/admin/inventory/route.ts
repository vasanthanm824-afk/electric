import { NextResponse } from 'next/server';
import { z } from 'zod';
import { recordAuditLog, revalidateStorefront } from '@/lib/admin/audit';
import { requireAdminPermission } from '@/lib/auth/session';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const stockAdjustSchema = z.object({
  product_id: z.string().uuid(),
  delta: z.number().int().refine((n) => n !== 0, 'Delta cannot be 0'),
  reason: z.string().trim().min(2, 'Adjustment reason is required').max(200),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireAdminPermission('inventory');
    const body = await request.json();
    const parsed = stockAdjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid stock adjustment' },
        { status: 400 },
      );
    }

    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();
    const { data, error } = await db.rpc('adjust_product_stock', {
      p_product_id: parsed.data.product_id,
      p_delta: parsed.data.delta,
      p_reason: parsed.data.reason,
      p_actor_id: ctx.user!.id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await recordAuditLog(ctx, {
      action: 'inventory.adjust',
      entity_type: 'product',
      entity_id: parsed.data.product_id,
      after_data: data,
    });

    revalidateStorefront();
    return NextResponse.json({ result: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Inventory adjustment failed' },
      { status: 403 },
    );
  }
}
