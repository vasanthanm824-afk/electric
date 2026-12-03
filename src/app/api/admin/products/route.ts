import { NextResponse } from 'next/server';
import { recordAuditLog, revalidateStorefront } from '@/lib/admin/audit';
import { requireAdminPermission } from '@/lib/auth/session';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { productEditorSchema } from '@/lib/validation/schemas';
import type { Json } from '@/types/database.types';

export async function POST(request: Request) {
  try {
    const ctx = await requireAdminPermission('products');
    const body = await request.json();
    const parsed = productEditorSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid product fields' },
        { status: 400 },
      );
    }

    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();
    const val = parsed.data;

    if (val.id) {
      const { data: current } = await db.from('products').select('*').eq('id', val.id).maybeSingle();
      if (!current) {
        return NextResponse.json({ error: 'Product not found' }, { status: 404 });
      }
      if (current.version !== val.version) {
        return NextResponse.json(
          {
            error: `Concurrency conflict: another admin saved version ${current.version} while you were editing version ${val.version}. Reload before saving.`,
            conflict: true,
          },
          { status: 409 },
        );
      }

      const nextVersion = current.version + 1;
      const updatePayload = {
        sku: val.sku,
        name: val.name,
        slug: val.slug,
        category_id: val.category_id,
        brand: val.brand || null,
        manufacturer: val.manufacturer || null,
        model_number: val.model_number || null,
        short_description: val.short_description || null,
        description: val.description || null,
        unit: val.unit || null,
        hsn_code: val.hsn_code || null,
        gst_rate: val.gst_rate,
        purchase_price: val.purchase_price ?? null,
        mrp: val.mrp ?? null,
        price: val.price ?? null,
        low_stock_threshold: val.low_stock_threshold,
        status: val.status,
        is_active: val.status === 'published',
        is_featured: val.is_featured,
        is_new_arrival: val.is_new_arrival,
        is_best_seller: val.is_best_seller,
        dimensions: val.dimensions || null,
        weight_grams: val.weight_grams ?? null,
        warranty_info: val.warranty_info || null,
        seo_title: val.seo_title || null,
        seo_description: val.seo_description || null,
        specifications: val.specifications as Json,
        related_product_ids: val.related_product_ids,
        model_3d_url: typeof body.model_3d_url === 'string' ? body.model_3d_url || null : current.model_3d_url,
        model_usdz_url: typeof body.model_usdz_url === 'string' ? body.model_usdz_url || null : current.model_usdz_url,
        ar_enabled: typeof body.ar_enabled === 'boolean' ? body.ar_enabled : current.ar_enabled,
        ar_placement: ['floor', 'wall', 'ceiling'].includes(body.ar_placement) ? body.ar_placement : current.ar_placement,
        version: nextVersion,
      };

      const { data: updated, error } = await db
        .from('products')
        .update(updatePayload)
        .eq('id', val.id)
        .select('*')
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      await db.from('product_versions').insert({
        product_id: val.id,
        version_number: current.version,
        snapshot: current as unknown as Json,
        changed_by: ctx.user?.id ?? null,
        change_summary: val.change_summary || 'Product updated',
      });

      await recordAuditLog(ctx, {
        action: 'product.update',
        entity_type: 'product',
        entity_id: val.id,
        before_data: current,
        after_data: updated,
      });

      revalidateStorefront(updated.slug);
      return NextResponse.json({ product: updated });
    }

    // Create new product
    const openingStock = Math.max(0, Number(body.opening_stock ?? 0) || 0);
    const { data: created, error } = await db
      .from('products')
      .insert({
        sku: val.sku,
        name: val.name,
        slug: val.slug,
        category_id: val.category_id,
        brand: val.brand || null,
        manufacturer: val.manufacturer || null,
        model_number: val.model_number || null,
        short_description: val.short_description || null,
        description: val.description || null,
        unit: val.unit || null,
        hsn_code: val.hsn_code || null,
        gst_rate: val.gst_rate,
        purchase_price: val.purchase_price ?? null,
        mrp: val.mrp ?? null,
        price: val.price ?? null,
        opening_stock: openingStock,
        stock_qty: openingStock,
        low_stock_threshold: val.low_stock_threshold,
        status: val.status,
        is_active: val.status === 'published',
        is_featured: val.is_featured,
        is_new_arrival: val.is_new_arrival,
        is_best_seller: val.is_best_seller,
        dimensions: val.dimensions || null,
        weight_grams: val.weight_grams ?? null,
        warranty_info: val.warranty_info || null,
        seo_title: val.seo_title || null,
        seo_description: val.seo_description || null,
        specifications: val.specifications as Json,
        related_product_ids: val.related_product_ids,
        version: 1,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (openingStock > 0) {
      await db.from('inventory_movements').insert({
        product_id: created.id,
        delta: openingStock,
        reason: 'opening',
        created_by: ctx.user?.id ?? null,
      });
    }

    await recordAuditLog(ctx, {
      action: 'product.create',
      entity_type: 'product',
      entity_id: created.id,
      after_data: created,
    });

    revalidateStorefront(created.slug);
    return NextResponse.json({ product: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to save product' },
      { status: 403 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAdminPermission('products');
    const body = (await request.json()) as {
      action: 'bulk_status' | 'restore_version' | 'quick_price';
      ids?: string[];
      status?: 'draft' | 'published' | 'archived';
      product_id?: string;
      version_id?: string;
      price?: number;
      mrp?: number | null;
    };

    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();

    if (body.action === 'bulk_status' && body.ids?.length && body.status) {
      const { error } = await db
        .from('products')
        .update({ status: body.status, is_active: body.status === 'published' })
        .in('id', body.ids);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await recordAuditLog(ctx, {
        action: 'product.bulk_status',
        entity_type: 'product',
        after_data: { ids: body.ids, status: body.status },
      });
      revalidateStorefront();
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'quick_price' && body.product_id && typeof body.price === 'number') {
      const { data: updated, error } = await db
        .from('products')
        .update({ price: body.price, mrp: body.mrp ?? undefined })
        .eq('id', body.product_id)
        .select('slug')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      revalidateStorefront(updated.slug);
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'restore_version' && body.version_id) {
      const { data: ver } = await db
        .from('product_versions')
        .select('*')
        .eq('id', body.version_id)
        .single();
      if (!ver) return NextResponse.json({ error: 'Version not found' }, { status: 404 });
      const snap = ver.snapshot as Record<string, unknown>;
      const { data: restored, error } = await db
        .from('products')
        .update({
          name: String(snap.name),
          description: (snap.description as string | null) ?? null,
          price: (snap.price as number | null) ?? null,
          mrp: (snap.mrp as number | null) ?? null,
          brand: (snap.brand as string | null) ?? null,
          specifications: (snap.specifications as Json) ?? {},
          version: Number(snap.version ?? 1) + 1,
        })
        .eq('id', ver.product_id)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await recordAuditLog(ctx, {
        action: 'product.restore_version',
        entity_type: 'product',
        entity_id: ver.product_id,
        after_data: restored,
      });
      revalidateStorefront(restored.slug);
      return NextResponse.json({ product: restored });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Action failed' },
      { status: 403 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await requireAdminPermission('delete_permanent');
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const confirmSku = searchParams.get('confirmSku');

    if (!id || !confirmSku) {
      return NextResponse.json({ error: 'Product ID and SKU confirmation are required.' }, { status: 400 });
    }

    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();
    const { data: prod } = await db.from('products').select('id, sku, slug').eq('id', id).maybeSingle();
    if (!prod) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    if (prod.sku !== confirmSku.trim()) {
      return NextResponse.json({ error: 'SKU confirmation did not match.' }, { status: 400 });
    }

    const { count } = await db
      .from('order_items')
      .select('id', { count: 'exact', head: true })
      .eq('product_id', id);
    if ((count ?? 0) > 0) {
      return NextResponse.json(
        { error: 'Cannot permanently delete products with existing order history. Archive it instead.' },
        { status: 400 },
      );
    }

    const { error } = await db.from('products').delete().eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await recordAuditLog(ctx, {
      action: 'product.delete_permanent',
      entity_type: 'product',
      entity_id: id,
      before_data: prod,
    });
    revalidateStorefront(prod.slug);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete blocked' },
      { status: 403 },
    );
  }
}
