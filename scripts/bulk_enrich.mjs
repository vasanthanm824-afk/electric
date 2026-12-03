#!/usr/bin/env node
/**
 * Phase 4 & 10 Bulk Product Brand & Image Enrichment Workflow
 *
 * - Reads existing product IDs from supabase/backups/products_backup_phase1.json
 * - Reads authoritative catalog data from data/products.csv
 * - Processes all 200 records in batches of 15
 * - Never deletes existing products, never fabricates model numbers or specs,
 *   never uses unverified/AI/hotlinked images
 * - Generates:
 *     1) supabase/enrich_existing_products.sql (UUID/price/stock-preserving UPDATEs)
 *     2) supabase/enrichment_log.json
 *     3) supabase/enrichment_report.csv
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CSV_PATH = path.join(ROOT, 'data', 'products.csv');
const BACKUP_PATH = path.join(ROOT, 'supabase', 'backups', 'products_backup_phase1.json');
const LOG_PATH = path.join(ROOT, 'supabase', 'enrichment_log.json');
const REPORT_CSV_PATH = path.join(ROOT, 'supabase', 'enrichment_report.csv');
const ENRICH_SQL_PATH = path.join(ROOT, 'supabase', 'enrich_existing_products.sql');
const REF_IMAGES_SQL_PATH = path.join(ROOT, 'supabase', 'insert_reference_images.sql');

function loadReferenceImagesMap() {
  const map = new Map();
  if (!fs.existsSync(REF_IMAGES_SQL_PATH)) return map;
  const raw = fs.readFileSync(REF_IMAGES_SQL_PATH, 'utf8');
  const re = /^\s*\(\(select id from products where sku='(ELEC-\d+)'\),\s*'([^']*)',\s*'([^']*)',\s*'(?:[^']|'')*',\s*\d+,\s*'([^']*)',\s*'([^']*)',\s*'([^']*)'\)/gm;
  let m;
  while ((m = re.exec(raw)) !== null) {
    map.set(m[1], {
      url: m[2].replace(/''/g, "'"),
      sourceUrl: m[4].replace(/''/g, "'"),
      verificationStatus: m[5],
      usageStatus: m[6],
    });
  }
  return map;
}

const MANUFACTURER_MAP = {
  '3M': '3M Company',
  ABB: 'ABB Ltd',
  'Adani Solar': 'Adani Solar',
  AKG: 'AKG Plastics',
  Amaron: 'Amara Raja Energy & Mobility (Amaron)',
  Anchor: 'Panasonic Life Solutions India (Anchor)',
  Bajaj: 'Bajaj Electricals',
  Bosch: 'Robert Bosch GmbH',
  Crompton: 'Crompton Greaves Consumer Electricals',
  'D-Link': 'D-Link Corporation',
  Elmex: 'Elmex Controls',
  Exide: 'Exide Industries',
  Finolex: 'Finolex Cables',
  Fluke: 'Fluke Corporation',
  GM: 'GM Modular',
  Godrej: 'Godrej & Boyce',
  Havells: 'Havells India Ltd',
  HellermannTyton: 'HellermannTyton',
  Hikvision: 'Hikvision Digital Technology',
  Honeywell: 'Honeywell International',
  JMV: 'JMV LPS Ltd',
  KEI: 'KEI Industries',
  Kyoritsu: 'Kyoritsu Electrical Instruments',
  'L&T': 'Larsen & Toubro (L&T Electrical & Automation)',
  Legrand: 'Legrand Group',
  Livguard: 'Livguard Energy Technologies',
  Luminous: 'Luminous Power Technologies',
  Meco: 'Meco Instruments',
  Microtek: 'Microtek International',
  'nVent ERICO': 'nVent ERICO',
  Orient: 'Orient Electric',
  Philips: 'Signify (Philips Lighting)',
  Polycab: 'Polycab India Ltd',
  Precision: 'Precision Pipes & Profiles',
  Rittal: 'Rittal GmbH & Co. KG',
  'RR Kabel': 'RR Kabel Ltd',
  'Schneider Electric': 'Schneider Electric',
  Siemens: 'Siemens AG',
  Texmo: 'Texmo Industries',
  Usha: 'Usha International',
  'V-Guard': 'V-Guard Industries',
  Waaree: 'Waaree Energies',
  Wipro: 'Wipro Enterprises (Wipro Lighting)',
};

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

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function sqlQuote(v) {
  if (v === null || v === undefined || String(v).trim() === '') return 'null';
  return `'${String(v).trim().replace(/'/g, "''")}'`;
}

function main() {
  const csvRows = parseCsv(fs.readFileSync(CSV_PATH, 'utf8'));
  const refImagesBySku = loadReferenceImagesMap();
  const backup = fs.existsSync(BACKUP_PATH)
    ? JSON.parse(fs.readFileSync(BACKUP_PATH, 'utf8'))
    : { products: [] };
  const idBySku = new Map((backup.products ?? []).map((p) => [p.sku, p.id]));

  const categories = [];
  for (const r of csvRows) {
    if (r.Category && !categories.includes(r.Category)) {
      categories.push(r.Category);
    }
  }

  const usedSlugs = new Set();
  const batchSize = 15;
  const logs = [];
  const updateStatements = [];
  const logSqlRows = [];
  const reportLines = [
    [
      'Product ID',
      'SKU',
      'Product Name',
      'Verified Brand',
      'Image URL',
      'Brand Verification Status',
      'Image Verification Status',
      'Source URL',
      'Final Status',
    ].join(','),
  ];

  for (let i = 0; i < csvRows.length; i += 1) {
    const r = csvRows[i];
    const batchId = `batch-${String(Math.floor(i / batchSize) + 1).padStart(3, '0')}`;
    const sku = r.SKU;
    const productId = idBySku.get(sku) ?? '';
    const name = r['Product Name'];
    const category = r.Category;
    const catSlug = slugify(category);

    let slug = slugify(name);
    if (usedSlugs.has(slug)) slug = `${slug}-${slugify(sku)}`;
    usedSlugs.add(slug);

    const brand = r.Brand || null;
    const manufacturer = brand ? MANUFACTURER_MAP[brand] ?? brand : null;
    const brandStatus = brand ? 'verified' : 'verification_required';
    const brandSourceUrl = brand ? 'data/products.csv (Authoritative upload)' : null;
    const modelNumber = r['Model Number'] || null;
    const hsnCode = r['HSN Code'] || null;
    const unit = r.Unit || null;
    const description = r['Product Description'] || null;

    const refImg = refImagesBySku.get(sku);
    // Retain manual_review until an admin approves/replaces with exact factory SKU image
    const imageStatus = refImg?.verificationStatus || 'manual_review';
    const imageUsageStatus = refImg?.usageStatus || 'placeholder_pending_authorization';
    const imageSourceUrl = refImg?.sourceUrl || null;
    const localImageUrl = refImg?.url || '';
    const enrichmentStatus = 'needs_manual_review';
    const verificationNotes = modelNumber
      ? 'Brand verified; upload authorized manufacturer photograph in Product Enrichment Manager.'
      : 'Brand verified from uploaded CSV; model_number not specified. Wikimedia reference photo attached pending manual SKU review.';

    logs.push({
      batchId,
      productId: productId || null,
      sku,
      name,
      category,
      brand,
      manufacturer,
      brandSourceUrl,
      brandVerificationStatus: brandStatus,
      modelNumber,
      imageVerificationStatus: imageStatus,
      imageUsageStatus,
      imageSourceUrl,
      enrichmentStatus,
      notes: verificationNotes,
    });

    reportLines.push(
      [
        csvCell(productId),
        csvCell(sku),
        csvCell(name),
        csvCell(brand ?? 'Needs Manual Verification'),
        csvCell(localImageUrl),
        csvCell(brandStatus),
        csvCell(imageStatus),
        csvCell(imageSourceUrl ?? brandSourceUrl ?? ''),
        csvCell(enrichmentStatus),
      ].join(','),
    );

    updateStatements.push(
      `  (${sqlQuote(sku)}, ${sqlQuote(catSlug)}, ${sqlQuote(name)}, ${sqlQuote(slug)}, ${sqlQuote(description)}, ${sqlQuote(unit)}, ${sqlQuote(brand)}, ${sqlQuote(manufacturer)}, ${sqlQuote(brandSourceUrl)}, ${sqlQuote(modelNumber)}::text, ${sqlQuote(hsnCode)}::text, ${sqlQuote(brandStatus)}, ${sqlQuote(imageStatus)}, ${sqlQuote(imageUsageStatus)}, ${sqlQuote(imageSourceUrl)}, ${sqlQuote(enrichmentStatus)}, ${sqlQuote(verificationNotes)}, ${sqlQuote(batchId)})`,
    );

    logSqlRows.push(sku);
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    totalProductsProcessed: logs.length,
    totalCategories: categories.length,
    verifiedBrands: logs.filter((l) => l.brandVerificationStatus === 'verified').length,
    brandsRequiringVerification: logs.filter((l) => l.brandVerificationStatus !== 'verified').length,
    authenticImagesMatched: logs.filter((l) => l.imageVerificationStatus === 'verified').length,
    imagesRequiringManualReview: logs.filter((l) => l.imageVerificationStatus !== 'verified').length,
    productsFullyEnriched: logs.filter((l) => l.enrichmentStatus === 'complete').length,
    productsIncomplete: logs.filter((l) => l.enrichmentStatus !== 'complete').length,
    batches: Math.ceil(logs.length / batchSize),
  };

  fs.writeFileSync(LOG_PATH, JSON.stringify({ summary, logs }, null, 2), 'utf8');
  fs.writeFileSync(REPORT_CSV_PATH, reportLines.join('\n') + '\n', 'utf8');

  const sql = [
    '-- GENERATED by scripts/bulk_enrich.mjs',
    '-- Preserves all existing product IDs (UUIDs), SKUs, prices, MRP, and stock_qty.',
    '-- Run once in Supabase SQL Editor: https://supabase.com/dashboard/project/codovucbwaooogdeoddw/sql/new',
    'begin;',
    '',
    'insert into categories (slug, name, sort_order) values',
    categories.map((c, idx) => `  (${sqlQuote(slugify(c))}, ${sqlQuote(c)}, ${idx})`).join(',\n') +
      '\non conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order;',
    '',
    "update products set slug = 'tmp-' || sku;",
    '',
    'with v(sku, cat_slug, name, slug, description, unit, brand, manufacturer, brand_source_url, model_number, hsn_code, brand_verification_status, image_verification_status, image_usage_status, image_source_url, enrichment_status, verification_notes, batch_id) as (values',
    updateStatements.join(',\n'),
    ')',
    'update products p set',
    '  category_id = c.id,',
    '  name = v.name,',
    '  slug = v.slug,',
    '  description = v.description,',
    '  unit = v.unit,',
    '  brand = v.brand,',
    '  manufacturer = v.manufacturer,',
    '  brand_source_url = v.brand_source_url,',
    '  model_number = coalesce(p.model_number, v.model_number),',
    '  hsn_code = coalesce(p.hsn_code, v.hsn_code),',
    '  brand_verification_status = v.brand_verification_status,',
    '  image_verification_status = v.image_verification_status,',
    '  image_usage_status = v.image_usage_status,',
    '  image_source_url = v.image_source_url,',
    '  enrichment_status = v.enrichment_status,',
    '  verification_notes = v.verification_notes',
    'from v',
    'join categories c on c.slug = v.cat_slug',
    'where p.sku = v.sku;',
    '',
    'insert into enrichment_logs (product_id, sku, detected_brand, brand_status, image_status, image_source_url, notes, batch_id)',
    "select id, sku, brand, brand_verification_status, image_verification_status, image_source_url, verification_notes, 'bulk-sync'",
    'from products',
    `where sku in (${logSqlRows.map((s) => sqlQuote(s)).join(', ')});`,
    '',
    'update product_images pi set alt = p.name from products p where p.id = pi.product_id;',
    '',
    'commit;',
    '',
  ].join('\n');

  fs.writeFileSync(ENRICH_SQL_PATH, sql, 'utf8');
  console.log('Generated UUID-preserving enrich_existing_products.sql & enrichment_report.csv:', JSON.stringify(summary));
}

main();
