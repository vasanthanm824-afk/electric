import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { recordAuditLog, revalidateStorefront } from '@/lib/admin/audit';
import { requireAdminPermission } from '@/lib/auth/session';
import { createAdminClient, hasServiceRoleKey } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Json } from '@/types/database.types';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const MAX_BYTES = 12 * 1024 * 1024;
const SIZES = [150, 400, 800, 1600] as const;

export async function POST(request: Request) {
  try {
    const ctx = await requireAdminPermission('photos');
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const productId = String(formData.get('productId') ?? '');
    const sku = String(formData.get('sku') ?? '').trim().toUpperCase();
    const alt = String(formData.get('alt') ?? '').trim();
    const setPrimary = formData.get('setPrimary') === 'true';

    if (!file || !productId || !sku) {
      return NextResponse.json({ error: 'File, productId, and SKU are required.' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
      return NextResponse.json({ error: 'Unsupported image format. Use JPG, PNG, WebP, or HEIC.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File exceeds 12 MB limit.' }, { status: 400 });
    }

    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();
    const rawBuffer = Buffer.from(await file.arrayBuffer());

    const { count } = await db
      .from('product_images')
      .select('id', { count: 'exact', head: true })
      .eq('product_id', productId);

    const indexPad = String((count ?? 0) + 1).padStart(2, '0');
    const timestamp = Date.now();
    const baseName = `${sku}-${indexPad}-${timestamp}`;

    const variants: Record<string, string> = {};
    let mainUrl = '';
    let mainStoragePath = '';

    for (const width of SIZES) {
      // Sharp strips EXIF/GPS metadata by default unless .withMetadata() is called
      const optimized = await sharp(rawBuffer)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: width === 150 ? 78 : 85 })
        .toBuffer();

      const storagePath = `products/${sku}/${baseName}-${width}.webp`;
      const { error: uploadErr } = await db.storage
        .from('product-images')
        .upload(storagePath, optimized, {
          contentType: 'image/webp',
          upsert: true,
          cacheControl: '31536000',
        });

      if (uploadErr) {
        return NextResponse.json({ error: uploadErr.message }, { status: 400 });
      }

      const { data: pub } = db.storage.from('product-images').getPublicUrl(storagePath);
      variants[String(width)] = pub.publicUrl;
      if (width === 800 || !mainUrl) {
        mainUrl = pub.publicUrl;
        mainStoragePath = storagePath;
      }
    }

    if (setPrimary) {
      await db.from('product_images').update({ is_primary: false }).eq('product_id', productId);
    }

    const { data: inserted, error: insErr } = await db
      .from('product_images')
      .insert({
        product_id: productId,
        url: mainUrl,
        storage_path: mainStoragePath,
        alt: alt || sku,
        sort_order: count ?? 0,
        is_primary: setPrimary || (count ?? 0) === 0,
        variants: variants as Json,
        usage_status: 'approved_upload',
        verification_status: 'verified',
      })
      .select('*')
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 400 });
    }

    await recordAuditLog(ctx, {
      action: 'photo.upload',
      entity_type: 'product_image',
      entity_id: inserted.id,
      after_data: { productId, sku, url: mainUrl },
    });

    revalidateStorefront();
    return NextResponse.json({ image: inserted });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Image upload failed' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAdminPermission('photos');
    const body = (await request.json()) as {
      action: 'set_primary' | 'update_alt' | 'reorder' | 'soft_delete' | 'restore';
      imageId?: string;
      productId?: string;
      alt?: string;
      orderedIds?: string[];
    };

    const db = hasServiceRoleKey() ? createAdminClient() : await createClient();

    if (body.action === 'set_primary' && body.imageId && body.productId) {
      await db.from('product_images').update({ is_primary: false }).eq('product_id', body.productId);
      await db
        .from('product_images')
        .update({ is_primary: true, sort_order: 0 })
        .eq('id', body.imageId);
    } else if (body.action === 'update_alt' && body.imageId) {
      await db.from('product_images').update({ alt: body.alt ?? '' }).eq('id', body.imageId);
    } else if (body.action === 'reorder' && body.orderedIds?.length) {
      for (let i = 0; i < body.orderedIds.length; i++) {
        await db.from('product_images').update({ sort_order: i }).eq('id', body.orderedIds[i]);
      }
    } else if (body.action === 'soft_delete' && body.imageId) {
      await db
        .from('product_images')
        .update({ deleted_at: new Date().toISOString(), is_primary: false })
        .eq('id', body.imageId);
    } else if (body.action === 'restore' && body.imageId) {
      await db.from('product_images').update({ deleted_at: null }).eq('id', body.imageId);
    } else {
      return NextResponse.json({ error: 'Invalid photo action' }, { status: 400 });
    }

    await recordAuditLog(ctx, {
      action: `photo.${body.action}`,
      entity_type: 'product_image',
      entity_id: body.imageId ?? body.productId ?? null,
    });
    revalidateStorefront();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Photo update failed' },
      { status: 403 },
    );
  }
}
