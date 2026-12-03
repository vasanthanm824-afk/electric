import { NextResponse } from 'next/server';
import { recordAuditLog, revalidateStorefront } from '@/lib/admin/audit';
import { requireAdminPermission } from '@/lib/auth/session';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { businessSettingsSchema } from '@/lib/validation/schemas';
import type { Json } from '@/types/database.types';
import type { OrderStatus } from '@/types/store';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? '');
    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();

    if (action === 'update_order') {
      const ctx = await requireAdminPermission('orders');
      const orderId = String(body.order_id ?? '');
      const status = String(body.status ?? '') as OrderStatus;
      const trackingNumber = body.tracking_number ? String(body.tracking_number).trim() : null;
      const courierName = body.courier_name ? String(body.courier_name).trim() : null;
      const internalNotes = body.internal_notes ? String(body.internal_notes).trim() : null;

      const { data: before } = await db.from('orders').select('*').eq('id', orderId).single();
      const { data: updated, error } = await db
        .from('orders')
        .update({
          status,
          tracking_number: trackingNumber,
          courier_name: courierName,
          internal_notes: internalNotes,
        })
        .eq('id', orderId)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await db.from('order_events').insert({
        order_id: orderId,
        status,
        note: body.note ? String(body.note) : `Order status updated to ${status}`,
      });
      await recordAuditLog(ctx, {
        action: 'order.update',
        entity_type: 'order',
        entity_id: orderId,
        before_data: before,
        after_data: updated,
      });
      return NextResponse.json({ order: updated });
    }

    if (action === 'review_wholesale') {
      const ctx = await requireAdminPermission('wholesale');
      const appId = String(body.application_id ?? '');
      const status = String(body.status ?? '') as 'approved' | 'rejected' | 'suspended' | 'pending';
      const tierId = body.tier_id ? String(body.tier_id) : null;
      const reason = body.rejection_reason ? String(body.rejection_reason).trim() : null;

      const { data: updated, error } = await db
        .from('wholesale_applications')
        .update({
          status,
          tier_id: tierId,
          rejection_reason: reason,
          reviewed_by: ctx.user?.id ?? null,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', appId)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await recordAuditLog(ctx, {
        action: `wholesale.${status}`,
        entity_type: 'wholesale_application',
        entity_id: appId,
        after_data: updated,
      });
      return NextResponse.json({ application: updated });
    }

    if (action === 'quote_rfq') {
      const ctx = await requireAdminPermission('wholesale');
      const quoteId = String(body.quotation_id ?? '');
      const items = (body.items as Array<{ id: string; quoted_unit_price: number; requested_qty: number }>) ?? [];

      let subtotal = 0;
      for (const item of items) {
        const line = Math.round(item.quoted_unit_price * item.requested_qty * 100) / 100;
        subtotal += line;
        await db
          .from('quotation_items')
          .update({ quoted_unit_price: item.quoted_unit_price, line_total: line })
          .eq('id', item.id);
      }
      const taxAmount = Math.round(subtotal * 0.18 * 100) / 100;
      const total = Math.round((subtotal + taxAmount) * 100) / 100;

      const { data: updated, error } = await db
        .from('quotations')
        .update({
          status: 'quoted',
          subtotal,
          tax_amount: taxAmount,
          total,
          admin_notes: body.admin_notes ? String(body.admin_notes) : null,
          valid_until: new Date(Date.now() + 14 * 86400 * 1000).toISOString(),
        })
        .eq('id', quoteId)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await recordAuditLog(ctx, {
        action: 'quotation.quoted',
        entity_type: 'quotation',
        entity_id: quoteId,
        after_data: updated,
      });
      return NextResponse.json({ quotation: updated });
    }

    if (action === 'save_category') {
      const ctx = await requireAdminPermission('products');
      const payload = {
        name: String(body.name ?? '').trim(),
        slug: String(body.slug ?? '').trim(),
        description: body.description ? String(body.description) : null,
        image_url: body.image_url ? String(body.image_url) : null,
        sort_order: Number(body.sort_order ?? 0) || 0,
        is_active: body.is_active !== false,
      };
      const id = body.id ? String(body.id) : null;
      const res = id
        ? await db.from('categories').update(payload).eq('id', id).select('*').single()
        : await db.from('categories').insert(payload).select('*').single();
      if (res.error) return NextResponse.json({ error: res.error.message }, { status: 400 });
      await recordAuditLog(ctx, { action: 'category.save', entity_type: 'category', entity_id: res.data.id, after_data: res.data });
      revalidateStorefront();
      return NextResponse.json({ category: res.data });
    }

    if (action === 'save_brand') {
      const ctx = await requireAdminPermission('products');
      const name = String(body.name ?? '').trim();
      const slug = String(body.slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      const payload = {
        name,
        slug,
        logo_url: body.logo_url ? String(body.logo_url) : null,
        is_featured: Boolean(body.is_featured),
        is_active: body.is_active !== false,
      };
      const id = body.id ? String(body.id) : null;
      const res = id
        ? await db.from('brands').update(payload).eq('id', id).select('*').single()
        : await db.from('brands').insert(payload).select('*').single();
      if (res.error) return NextResponse.json({ error: res.error.message }, { status: 400 });
      await recordAuditLog(ctx, { action: 'brand.save', entity_type: 'brand', entity_id: res.data.id, after_data: res.data });
      revalidateStorefront();
      return NextResponse.json({ brand: res.data });
    }

    if (action === 'save_coupon') {
      const ctx = await requireAdminPermission('pricing');
      const payload = {
        code: String(body.code ?? '').trim().toUpperCase(),
        discount_type: body.discount_type === 'fixed' ? ('fixed' as const) : ('percent' as const),
        discount_value: Number(body.discount_value ?? 10),
        min_order_value: Number(body.min_order_value ?? 0),
        max_discount: body.max_discount ? Number(body.max_discount) : null,
        scope: (['all', 'retail', 'wholesale'].includes(String(body.scope)) ? String(body.scope) : 'all') as 'all' | 'retail' | 'wholesale',
        is_active: body.is_active !== false,
      };
      const { data, error } = await db.from('coupons').upsert(payload, { onConflict: 'code' }).select('*').single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await recordAuditLog(ctx, { action: 'coupon.save', entity_type: 'coupon', entity_id: data.id, after_data: data });
      return NextResponse.json({ coupon: data });
    }

    if (action === 'save_homepage') {
      const ctx = await requireAdminPermission('settings');
      const { data, error } = await db
        .from('homepage_content')
        .update({
          announcement_text: String(body.announcement_text ?? ''),
          announcement_active: Boolean(body.announcement_active),
          hero_banners: (body.hero_banners ?? []) as Json,
          promo_offers: (body.promo_offers ?? []) as Json,
          why_shop_with_us: (body.why_shop_with_us ?? []) as Json,
        })
        .eq('id', 1)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await recordAuditLog(ctx, { action: 'homepage.save', entity_type: 'homepage_content', entity_id: '1', after_data: data });
      revalidateStorefront();
      return NextResponse.json({ homepage: data });
    }

    if (action === 'save_settings') {
      const ctx = await requireAdminPermission('settings');
      const parsed = businessSettingsSchema.safeParse(body.settings);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid settings' }, { status: 400 });
      }
      const { data, error } = await db
        .from('business_settings')
        .update({ ...parsed.data, updated_by: ctx.user?.id ?? null })
        .eq('id', 1)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await recordAuditLog(ctx, { action: 'settings.save', entity_type: 'business_settings', entity_id: '1', after_data: data });
      revalidateStorefront();
      return NextResponse.json({ settings: data });
    }

    if (action === 'assign_role') {
      const ctx = await requireAdminPermission('roles');
      const userId = String(body.user_id ?? '');
      const roleKey = String(body.role_key ?? '') as 'super_admin' | 'admin' | 'inventory_manager' | 'order_manager' | 'staff';
      const { error } = await db.from('user_roles').upsert(
        {
          user_id: userId,
          role_key: roleKey,
          is_active: body.is_active !== false,
          assigned_by: ctx.user?.id ?? null,
        },
        { onConflict: 'user_id' },
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await db.from('profiles').update({ role: 'admin' }).eq('id', userId);
      await recordAuditLog(ctx, { action: 'role.assign', entity_type: 'user_roles', entity_id: userId, after_data: { roleKey } });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown admin operation' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin operation failed' },
      { status: 403 },
    );
  }
}
