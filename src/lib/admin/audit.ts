import { revalidatePath } from 'next/cache';
import type { ServerSessionContext } from '@/lib/auth/session';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Json } from '@/types/database.types';

export async function recordAuditLog(
  ctx: ServerSessionContext,
  entry: {
    action: string;
    entity_type: string;
    entity_id?: string | null;
    before_data?: unknown;
    after_data?: unknown;
  },
) {
  try {
    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();
    await db.from('audit_logs').insert({
      actor_id: ctx.user?.id ?? null,
      actor_email: ctx.user?.email ?? null,
      actor_role: ctx.adminRole ?? 'admin',
      action: entry.action,
      entity_type: entry.entity_type,
      entity_id: entry.entity_id ?? null,
      before_data: (entry.before_data ?? null) as Json | null,
      after_data: (entry.after_data ?? null) as Json | null,
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

export function revalidateStorefront(productSlug?: string) {
  revalidatePath('/');
  revalidatePath('/products');
  if (productSlug) {
    revalidatePath(`/product/${productSlug}`);
  }
}
