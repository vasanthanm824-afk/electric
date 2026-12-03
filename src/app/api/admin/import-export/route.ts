import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { recordAuditLog, revalidateStorefront } from '@/lib/admin/audit';
import { requireAdminPermission } from '@/lib/auth/session';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  try {
    await requireAdminPermission('products');
    const { searchParams } = new URL(request.url);
    const exportType = searchParams.get('type') ?? 'products';
    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();

    let rows: Record<string, unknown>[] = [];
    if (exportType === 'orders') {
      const { data } = await db
        .from('orders')
        .select('order_number, status, payment_method, payment_status, subtotal, discount, cgst_amount, sgst_amount, igst_amount, shipping, total, customer_type, gstin, created_at')
        .order('created_at', { ascending: false });
      rows = (data ?? []) as Record<string, unknown>[];
    } else if (exportType === 'inventory') {
      const { data } = await db
        .from('products')
        .select('sku, name, brand, opening_stock, stock_qty, reserved_stock, low_stock_threshold, status')
        .order('sku');
      rows = (data ?? []) as Record<string, unknown>[];
    } else {
      const { data } = await db
        .from('products')
        .select('sku, name, slug, brand, unit, hsn_code, gst_rate, purchase_price, mrp, price, stock_qty, low_stock_threshold, status, is_featured, is_new_arrival, is_best_seller')
        .order('sku');
      rows = (data ?? []) as Record<string, unknown>[];
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const csv = XLSX.utils.sheet_to_csv(ws);
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="volt-${exportType}-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Export failed' },
      { status: 403 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAdminPermission('products');
    const body = (await request.json()) as {
      filename: string;
      rows: Array<{
        sku: string;
        name: string;
        category: string;
        brand?: string | null;
        unit?: string | null;
        hsn_code?: string | null;
        purchase_price?: number | null;
        mrp?: number | null;
        price?: number | null;
        stock_qty?: number | null;
        description?: string | null;
        status?: 'draft' | 'published' | 'archived';
      }>;
    };

    if (!Array.isArray(body.rows) || body.rows.length === 0) {
      return NextResponse.json({ error: 'No rows provided for import.' }, { status: 400 });
    }

    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();
    const [{ data: cats }, { data: existingProds }] = await Promise.all([
      db.from('categories').select('id, name, slug'),
      db.from('products').select('id, sku, slug'),
    ]);

    const catMap = new Map<string, string>();
    for (const c of cats ?? []) {
      catMap.set(c.name.toLowerCase(), c.id);
      catMap.set(c.slug.toLowerCase(), c.id);
    }
    const existingMap = new Map((existingProds ?? []).map((p) => [p.sku.toUpperCase(), p]));

    const seenSkus = new Set<string>();
    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    const errors: Array<{ row_number: number; sku: string; error_message: string }> = [];

    for (let i = 0; i < body.rows.length; i++) {
      const r = body.rows[i];
      const rowNum = i + 2;
      const sku = (r.sku ?? '').trim().toUpperCase();
      if (!sku || !r.name?.trim()) {
        errors.push({ row_number: rowNum, sku, error_message: 'Missing SKU or product name' });
        skipped++;
        continue;
      }
      if (seenSkus.has(sku)) {
        errors.push({ row_number: rowNum, sku, error_message: 'Duplicate SKU inside import file' });
        skipped++;
        continue;
      }
      seenSkus.add(sku);

      if ((r.price !== null && r.price !== undefined && r.price < 0) || (r.mrp !== null && r.mrp !== undefined && r.mrp < 0)) {
        errors.push({ row_number: rowNum, sku, error_message: 'Negative price is not allowed' });
        skipped++;
        continue;
      }
      if (r.mrp != null && r.price != null && r.price > r.mrp) {
        errors.push({ row_number: rowNum, sku, error_message: 'Selling price exceeds MRP' });
        skipped++;
        continue;
      }

      const categoryId = catMap.get((r.category ?? '').trim().toLowerCase());
      const existing = existingMap.get(sku);

      if (existing) {
        // Update product fields — NEVER overwrite or remove product_images or stock silently
        const { error } = await db
          .from('products')
          .update({
            name: r.name.trim(),
            ...(categoryId ? { category_id: categoryId } : {}),
            brand: r.brand ?? undefined,
            unit: r.unit ?? undefined,
            hsn_code: r.hsn_code ?? undefined,
            purchase_price: r.purchase_price ?? undefined,
            mrp: r.mrp ?? undefined,
            price: r.price ?? undefined,
            description: r.description ?? undefined,
            ...(r.status ? { status: r.status, is_active: r.status === 'published' } : {}),
          })
          .eq('id', existing.id);

        if (error) {
          errors.push({ row_number: rowNum, sku, error_message: error.message });
          skipped++;
        } else {
          updated++;
        }
      } else {
        if (!categoryId) {
          errors.push({ row_number: rowNum, sku, error_message: `Unknown category: ${r.category}` });
          skipped++;
          continue;
        }
        const slug = `${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${sku.toLowerCase()}`;
        const stock = Math.max(0, Math.floor(Number(r.stock_qty ?? 0) || 0));
        const { error } = await db.from('products').insert({
          sku,
          name: r.name.trim(),
          slug,
          category_id: categoryId,
          brand: r.brand || null,
          unit: r.unit || null,
          hsn_code: r.hsn_code || null,
          purchase_price: r.purchase_price ?? null,
          mrp: r.mrp ?? null,
          price: r.price ?? null,
          opening_stock: stock,
          stock_qty: stock,
          description: r.description || null,
          status: r.status ?? 'draft',
          is_active: r.status === 'published',
        });

        if (error) {
          errors.push({ row_number: rowNum, sku, error_message: error.message });
          skipped++;
        } else {
          inserted++;
        }
      }
    }

    const { data: job } = await db
      .from('import_jobs')
      .insert({
        filename: body.filename || 'import.csv',
        total_rows: body.rows.length,
        inserted_count: inserted,
        updated_count: updated,
        skipped_count: skipped,
        error_count: errors.length,
        created_by: ctx.user?.id ?? null,
      })
      .select('*')
      .single();

    if (job && errors.length > 0) {
      await db.from('import_errors').insert(
        errors.map((e) => ({ job_id: job.id, ...e })),
      );
    }

    await recordAuditLog(ctx, {
      action: 'catalog.import',
      entity_type: 'import_jobs',
      entity_id: job?.id ?? null,
      after_data: { inserted, updated, skipped, errorCount: errors.length },
    });

    revalidateStorefront();
    return NextResponse.json({ inserted, updated, skipped, errors, job });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Import failed' },
      { status: 403 },
    );
  }
}
