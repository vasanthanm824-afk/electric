#!/usr/bin/env node
/**
 * Fetches CC-licensed / Public Domain electrical reference photographs from Wikimedia Commons
 * matched to each SKU's product type in data/products.csv, validates image bytes & dimensions,
 * saves SKU-named files under public/product-photos/<SKU>.<ext>, emits
 * supabase/insert_reference_images.sql, and updates supabase/enrichment_report.csv.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CSV_PATH = path.join(ROOT, 'data', 'products.csv');
const OUT_DIR = path.join(ROOT, 'public', 'product-photos');
const SQL_PATH = path.join(ROOT, 'supabase', 'insert_reference_images.sql');
const REPORT_CSV_PATH = path.join(ROOT, 'supabase', 'enrichment_report.csv');

const CATEGORY_FALLBACK_QUERY = {
  'wires-cables': 'electrical copper wire cable',
  'switches-sockets': 'light switch wall',
  'mcb-rccb-distribution': 'miniature circuit breaker DIN rail',
  lighting: 'LED light bulb',
  'fans-ventilation': 'ceiling fan',
  'conduits-accessories': 'electrical conduit pipe',
  'plugs-tops-extensions': 'power strip extension cord',
  'motor-pump-accessories': 'electric motor capacitor',
  'electrical-protection-control': 'electrical relay contactor',
  'distribution-panel-accessories': 'electrical distribution panel DIN rail',
  'earthing-lightning-protection': 'grounding rod electrical earthing',
  'tools-testers': 'digital multimeter',
  'industrial-switchgear': 'circuit breaker',
  'communication-networking': 'cat6 ethernet cable RJ45',
  'doorbells-security': 'smoke detector alarm',
  'heating-appliances-electrical': 'electric kettle',
  'solar-power-backup': 'solar photovoltaic panel',
  'battery-ups-accessories': '12V lead acid battery',
  'electrical-hardware-consumables': 'electrical insulation tape',
  'outdoor-utility-lighting': 'LED street light outdoor',
};

function getProductSearchQuery(sku, name, categorySlug) {
  const n = name.toLowerCase();
  if (n.includes('copper wire') || n.includes('frls') || n.includes('earth wire')) return 'insulated copper electrical wire';
  if (n.includes('copper cable') || n.includes('pump cable') || n.includes('battery cable') || n.includes('power cord') || n.includes('solar dc cable')) return 'electric power cable copper';
  if (n.includes('usb')) return 'USB power outlet';
  if (n.includes('socket') || n.includes('faceplate')) return 'electrical wall socket';
  if (n.includes('switch') || n.includes('regulator') || n.includes('blank modular')) return 'light switch wall';
  if (n.includes('mcb') || n.includes('rccb') || n.includes('mccb')) return 'miniature circuit breaker DIN rail';
  if (n.includes('distribution board') || n.includes('busbar') || n.includes('din rail')) return 'electrical distribution board';
  if (n.includes('led bulb')) return 'LED light bulb';
  if (n.includes('batten') || n.includes('tube')) return 'fluorescent LED tube light';
  if (n.includes('panel light') || n.includes('downlight') || n.includes('canopy')) return 'LED ceiling downlight';
  if (n.includes('flood light') || n.includes('high bay')) return 'LED floodlight';
  if (n.includes('street light') || n.includes('garden light') || n.includes('bulkhead') || n.includes('solar wall light') || n.includes('rope light')) return 'LED street light';
  if (n.includes('ceiling fan')) return 'ceiling fan';
  if (n.includes('wall fan') || n.includes('table fan') || n.includes('pedestal fan')) return 'electric desk fan';
  if (n.includes('exhaust fan') || n.includes('cooling fan')) return 'exhaust ventilation fan';
  if (n.includes('capacitor')) return 'electrical capacitor';
  if (n.includes('conduit') || n.includes('bend') || n.includes('coupler') || n.includes('duct')) return 'electrical conduit pipe';
  if (n.includes('junction box') || n.includes('earth pit')) return 'electrical junction box';
  if (n.includes('cable tie')) return 'cable ties nylon';
  if (n.includes('cable gland')) return 'cable gland electrical';
  if (n.includes('screw') || n.includes('wall plug')) return 'wall anchor screw';
  if (n.includes('plug') || n.includes('adapter')) return 'AC power plug';
  if (n.includes('extension') || n.includes('power strip')) return 'power strip extension cord';
  if (n.includes('starter') || n.includes('control panel') || n.includes('control box')) return 'electrical control cabinet';
  if (n.includes('contactor') || n.includes('relay')) return 'electrical relay';
  if (n.includes('stabilizer') || n.includes('inverter') || n.includes('ups')) return 'power inverter UPS';
  if (n.includes('terminal block') || n.includes('link')) return 'DIN rail terminal block';
  if (n.includes('indicator lamp') || n.includes('push button') || n.includes('selector switch')) return 'emergency stop push button';
  if (n.includes('earth') || n.includes('lightning')) return 'lightning rod earthing';
  if (n.includes('multimeter') || n.includes('lux meter') || n.includes('insulation tester') || n.includes('resistance tester')) return 'digital multimeter';
  if (n.includes('clamp meter')) return 'clamp meter electrical';
  if (n.includes('voltage tester') || n.includes('screwdriver')) return 'insulated screwdriver electrician';
  if (n.includes('wire stripper') || n.includes('cutter') || n.includes('crimping')) return 'wire stripper crimping pliers';
  if (n.includes('cat6') || n.includes('patch cord') || n.includes('telephone cable')) return 'ethernet patch cable RJ45';
  if (n.includes('rj45')) return 'RJ45 ethernet connector';
  if (n.includes('coaxial')) return 'coaxial cable';
  if (n.includes('network switch')) return 'ethernet network switch';
  if (n.includes('door bell') || n.includes('door phone')) return 'intercom doorbell';
  if (n.includes('motion sensor')) return 'PIR motion sensor';
  if (n.includes('smoke detector')) return 'smoke detector';
  if (n.includes('water heater') || n.includes('geyser') || n.includes('heating element')) return 'electric water heater';
  if (n.includes('kettle')) return 'electric kettle';
  if (n.includes('iron')) return 'electric clothes iron';
  if (n.includes('room heater')) return 'portable electric heater';
  if (n.includes('motor')) return 'electric induction motor';
  if (n.includes('solar panel')) return 'solar photovoltaic panel';
  if (n.includes('solar') || n.includes('mc4')) return 'MC4 solar connector';
  if (n.includes('battery')) return 'sealed lead acid battery';
  if (n.includes('tape') || n.includes('sleeve') || n.includes('heat shrink')) return 'electrical insulation tape';
  if (n.includes('solder')) return 'soldering wire tin';
  if (n.includes('lug') || n.includes('ferrule')) return 'crimp connector terminal';
  if (n.includes('contact cleaner')) return 'aerosol spray bottle';
  return CATEGORY_FALLBACK_QUERY[categorySlug] ?? 'electrical hardware component';
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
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

function sqlQuote(v) {
  if (v === null || v === undefined || String(v).trim() === '') return 'null';
  return `'${String(v).trim().replace(/'/g, "''")}'`;
}

const BAD_TITLE_RE = /18\d\d|19[0-7]\d|experimenter|diagram|schematic|patent|catalog|blueprint|icon|logo|clipart|drawing|historical|abandoned|ruin|vines|map|countries|ownership|chart|graph|toughbook|laptop|magazine|book|ruhmkorff|tesla|sturgeon|lillian|kirche|mustermann|nanik|medieval|brooch|findid|railway|poster|spark_gap|overcharged|boiled|corroded|swelled|hager_c10|toroidal|antenna_loading|disassembled/i;

function isValidBitmap(buf) {
  if (!buf || buf.length < 1000) return false;
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return false;
}

const queryCachePath = path.join(ROOT, 'supabase', 'wikimedia_cache.json');
const queryCache = new Map(
  fs.existsSync(queryCachePath)
    ? Object.entries(JSON.parse(fs.readFileSync(queryCachePath, 'utf8')))
    : [],
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithRetry(url, attempts = 6) {
  for (let i = 0; i < attempts; i += 1) {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'VoltStoreEnricher/1.0 (https://localhost; contact@volt-local)' },
    });
    if (res.status === 429 || res.status === 503) {
      const retryAfter = Number(res.headers.get('retry-after'));
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 4000 * (i + 1);
      await sleep(waitMs);
      continue;
    }
    return res;
  }
  throw new Error(`HTTP 429/503 after retries for ${url}`);
}

async function searchWikimediaCandidates(query) {
  if (queryCache.has(query)) {
    return (queryCache.get(query) ?? []).filter((c) => !BAD_TITLE_RE.test(c.title));
  }
  await sleep(1100);
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=' +
    encodeURIComponent(`filetype:bitmap ${query}`) +
    '&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=640&format=json';

  const res = await fetchWithRetry(url);
  if (!res.ok) throw new Error(`Wikimedia search HTTP ${res.status} for "${query}"`);
  const json = await res.json();
  const pages = Object.values(json.query?.pages ?? {});
  const candidates = pages
    .map((p) => {
      const info = p.imageinfo?.[0];
      if (!info) return null;
      return {
        title: p.title,
        pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
        thumbUrl: info.thumburl || info.url,
        mime: info.mime,
        width: info.width ?? 0,
        height: info.height ?? 0,
        license: info.extmetadata?.LicenseShortName?.value ?? 'CC/Public',
      };
    })
    .filter(
      (c) =>
        c &&
        ['image/jpeg', 'image/png', 'image/webp'].includes(c.mime) &&
        c.width >= 300 &&
        c.height >= 300 &&
        !BAD_TITLE_RE.test(c.title),
    );

  queryCache.set(query, candidates);
  fs.writeFileSync(queryCachePath, JSON.stringify(Object.fromEntries(queryCache), null, 2), 'utf8');
  return candidates;
}

const downloadedCache = new Map();

async function downloadCandidate(cand) {
  if (downloadedCache.has(cand.thumbUrl)) return downloadedCache.get(cand.thumbUrl);
  await sleep(350);
  const res = await fetchWithRetry(cand.thumbUrl);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  const fmt = isValidBitmap(buf);
  if (!fmt) return null;
  const payload = { buf, fmt };
  downloadedCache.set(cand.thumbUrl, payload);
  return payload;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const rows = parseCsv(fs.readFileSync(CSV_PATH, 'utf8'));

  const sqlRows = [];
  const reportLines = [
    'SKU,Product Name,Verified Brand,Brand Source,Image URL,Image Source,Image Verification Status,Download Status,Final Status',
  ];

  let matchedCount = 0;
  let failedCount = 0;

  for (let idx = 0; idx < rows.length; idx += 1) {
    const r = rows[idx];
    const sku = r.SKU;
    const name = r['Product Name'];
    const catSlug = slugify(r.Category);
    const brand = r.Brand || 'BRAND VERIFICATION REQUIRED';
    const brandSource = r.Brand ? 'data/products.csv (Authoritative upload)' : '';

    // Preserve already downloaded ELEC-0011 if present
    const existingJpg = path.join(OUT_DIR, `${sku}.jpg`);
    let chosenUrl = '';
    let sourceUrl = '';
    let usageStatus = 'placeholder_pending_authorization';
    let downloadStatus = 'pending_authorized_source';

    if (sku === 'ELEC-0011' && fs.existsSync(existingJpg)) {
      chosenUrl = '/product-photos/ELEC-0011.jpg';
      sourceUrl = 'https://commons.wikimedia.org/wiki/File:White_light_switch.jpg';
      usageStatus = 'wikimedia_cc_by_sa_4_0_reference';
      downloadStatus = 'downloaded_local_reference';
      matchedCount += 1;
    } else {
      const q = getProductSearchQuery(sku, name, catSlug);
      let candidates = await searchWikimediaCandidates(q);
      if (candidates.length === 0) {
        candidates = await searchWikimediaCandidates(CATEGORY_FALLBACK_QUERY[catSlug] ?? 'electrical');
      }

      if (candidates.length > 0) {
        // Rotate across top candidates for visual variety among similar products
        const startOffset = idx % Math.min(candidates.length, 4);
        const ordered = [
          ...candidates.slice(startOffset),
          ...candidates.slice(0, startOffset),
        ];

        for (const cand of ordered) {
          const downloaded = await downloadCandidate(cand);
          if (downloaded) {
            const filename = `${sku}.${downloaded.fmt}`;
            fs.writeFileSync(path.join(OUT_DIR, filename), downloaded.buf);
            chosenUrl = `/product-photos/${filename}`;
            sourceUrl = cand.pageUrl;
            const licSlug = slugify(cand.license || 'cc').replace(/-/g, '_');
            usageStatus = `wikimedia_${licSlug}_reference`;
            downloadStatus = 'downloaded_local_reference';
            matchedCount += 1;
            break;
          }
        }
      }
    }

    if (!chosenUrl) {
      failedCount += 1;
    } else {
      sqlRows.push(
        `  ((select id from products where sku=${sqlQuote(sku)}), ${sqlQuote(chosenUrl)}, ${sqlQuote(`public${chosenUrl}`)}, ${sqlQuote(name)}, 0, ${sqlQuote(sourceUrl)}, 'manual_review', ${sqlQuote(usageStatus)})`,
      );
    }

    reportLines.push(
      [
        csvCell(sku),
        csvCell(name),
        csvCell(brand),
        csvCell(brandSource),
        csvCell(chosenUrl),
        csvCell(sourceUrl),
        csvCell('manual_review'),
        csvCell(downloadStatus),
        csvCell('needs_manual_review'),
      ].join(','),
    );

    if ((idx + 1) % 25 === 0) {
      console.log(`Processed ${idx + 1}/${rows.length} (matched: ${matchedCount}, failed: ${failedCount})`);
    }
  }

  const sql = [
    '-- Auto-generated Wikimedia Commons CC/Public reference images for all matched SKUs.',
    'begin;',
    'insert into product_images (product_id, url, storage_path, alt, sort_order, source_url, verification_status, usage_status)',
    'select v.product_id, v.url, v.storage_path, v.alt, v.sort_order, v.source_url, v.verification_status, v.usage_status',
    'from (values',
    sqlRows.join(',\n'),
    ') as v(product_id, url, storage_path, alt, sort_order, source_url, verification_status, usage_status)',
    'where v.product_id is not null',
    '  and not exists (select 1 from product_images pi where pi.product_id = v.product_id);',
    'commit;',
    '',
  ].join('\n');

  fs.writeFileSync(SQL_PATH, sql, 'utf8');
  fs.writeFileSync(REPORT_CSV_PATH, `${reportLines.join('\n')}\n`, 'utf8');
  console.log(`Done! Matched & downloaded: ${matchedCount}/200, Failed: ${failedCount}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
