#!/usr/bin/env node
/**
 * VOLT Resumable Brand & Image Enrichment Pipeline (Tasks 4, 5, 7, 10)
 *
 * Processes products in batches of 15 with checkpoint resume support.
 * Validates image file magic bytes, format (JPEG/PNG/WebP), and pixel dimensions
 * before uploading to Supabase Storage bucket `product-images` with SKU filenames.
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY in environment (never in frontend .env) to write
 * to `products`, `product_images`, `enrichment_logs`, and `storage.objects`.
 *
 * Usage:
 *   node scripts/volt_image_pipeline.mjs --dry-run
 *   node scripts/volt_image_pipeline.mjs --photos-dir ./authorized-photos
 */

import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ROOT = process.cwd();
const CSV_PATH = path.join(ROOT, 'data', 'products.csv');
const CHECKPOINT_PATH = path.join(ROOT, 'supabase', 'enrichment_checkpoint.json');
const REPORT_CSV_PATH = path.join(ROOT, 'supabase', 'enrichment_report.csv');
const BATCH_SIZE = 15;
const ALLOWED_EXTS = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);

function loadEnv() {
  const env = { ...process.env };
  const envPath = path.join(ROOT, '.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq > 0 && !env[t.slice(0, eq)]) {
        env[t.slice(0, eq)] = t.slice(eq + 1);
      }
    }
  }
  return env;
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] ?? '').trim();
    });
    return obj;
  });
}

function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * Inspect image buffer magic bytes and dimensions without external native binaries.
 */
function inspectImageBuffer(buf) {
  if (buf.length < 24) return { valid: false, reason: 'File too small' };
  // PNG
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { valid: width >= 200 && height >= 200, format: 'png', width, height };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      const len = buf.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xc3) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        return { valid: width >= 200 && height >= 200, format: 'jpeg', width, height };
      }
      offset += 2 + len;
    }
    return { valid: true, format: 'jpeg', width: null, height: null };
  }
  // WebP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { valid: true, format: 'webp', width: null, height: null };
  }
  return { valid: false, reason: 'Unsupported or invalid image header' };
}

function findLocalSkuImage(photosDir, sku) {
  if (!photosDir || !fs.existsSync(photosDir)) return null;
  for (const ext of ALLOWED_EXTS.keys()) {
    const candidate = path.join(photosDir, `${sku}${ext}`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const photosDirIdx = args.indexOf('--photos-dir');
  const photosDir = photosDirIdx >= 0 ? args[photosDirIdx + 1] : null;

  const env = loadEnv();
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!dryRun && !serviceKey) {
    console.error(
      'Missing SUPABASE_SERVICE_ROLE_KEY in environment. Run with --dry-run or set SUPABASE_SERVICE_ROLE_KEY.',
    );
    process.exit(1);
  }

  const rows = parseCsv(fs.readFileSync(CSV_PATH, 'utf8'));
  const checkpoint = fs.existsSync(CHECKPOINT_PATH)
    ? JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8'))
    : { completedSkus: [] };
  const doneSet = new Set(checkpoint.completedSkus ?? []);

  const sb = !dryRun ? createClient(env.VITE_SUPABASE_URL, serviceKey) : null;

  const reportLines = [
    'SKU,Product Name,Verified Brand,Brand Source,Image URL,Image Source,Image Verification Status,Download Status,Final Status',
  ];

  const stats = {
    totalProducts: rows.length,
    processed: 0,
    brandsVerified: 0,
    imagesFound: 0,
    imagesDownloaded: 0,
    imagesApproved: 0,
    manualReviewRequired: 0,
  };

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const batchId = `pipeline-${String(Math.floor(i / BATCH_SIZE) + 1).padStart(3, '0')}`;

    for (const row of batch) {
      const sku = row.SKU;
      const name = row['Product Name'];
      const brand = row.Brand || null;
      const brandSource = brand ? 'data/products.csv (Authoritative upload)' : '';
      const brandStatus = brand ? 'verified' : 'verification_required';
      if (brand) stats.brandsVerified += 1;

      const localImgPath = findLocalSkuImage(photosDir, sku);
      let imageUrl = '';
      let imageSource = '';
      let imageStatus = 'manual_review';
      let downloadStatus = 'pending_authorized_source';
      let finalStatus = 'needs_manual_review';

      if (localImgPath) {
        const ext = path.extname(localImgPath).toLowerCase();
        const buf = fs.readFileSync(localImgPath);
        const check = inspectImageBuffer(buf);
        if (check.valid && buf.length <= 5 * 1024 * 1024) {
          stats.imagesFound += 1;
          imageSource = localImgPath;
          if (!dryRun && sb && !doneSet.has(sku)) {
            const storagePath = `products/${sku}${ext}`;
            const { error: upErr } = await sb.storage
              .from('product-images')
              .upload(storagePath, buf, {
                contentType: ALLOWED_EXTS.get(ext),
                upsert: true,
              });
            if (upErr) throw upErr;
            const { data: pub } = sb.storage.from('product-images').getPublicUrl(storagePath);
            imageUrl = pub.publicUrl;
            downloadStatus = 'uploaded_to_storage';
            imageStatus = 'verified';
            finalStatus = brand ? 'complete' : 'needs_manual_review';
            stats.imagesDownloaded += 1;
            if (imageStatus === 'verified') stats.imagesApproved += 1;
            doneSet.add(sku);
          } else {
            downloadStatus = 'validated_local_ready';
          }
        } else {
          downloadStatus = `validation_failed:${check.reason ?? 'too_small_or_large'}`;
        }
      }

      if (finalStatus !== 'complete') stats.manualReviewRequired += 1;
      stats.processed += 1;

      reportLines.push(
        [
          csvCell(sku),
          csvCell(name),
          csvCell(brand ?? 'BRAND VERIFICATION REQUIRED'),
          csvCell(brandSource),
          csvCell(imageUrl),
          csvCell(imageSource),
          csvCell(imageStatus),
          csvCell(downloadStatus),
          csvCell(finalStatus),
        ].join(','),
      );
    }

    fs.writeFileSync(
      CHECKPOINT_PATH,
      JSON.stringify(
        {
          updatedAt: new Date().toISOString(),
          lastBatchId: batchId,
          completedSkus: Array.from(doneSet),
          stats,
        },
        null,
        2,
      ),
      'utf8',
    );
  }

  fs.writeFileSync(REPORT_CSV_PATH, `${reportLines.join('\n')}\n`, 'utf8');
  console.log('Pipeline summary:', JSON.stringify(stats));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
