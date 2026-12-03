import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const PHOTOS_DIR = path.join(ROOT, 'public', 'product-photos');
const SQL_PATH = path.join(ROOT, 'supabase', 'insert_reference_images.sql');
const REPORT_PATH = path.join(ROOT, 'supabase', 'enrichment_report.csv');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const OVERRIDE_GROUPS = [
  {
    skus: ['ELEC-0001', 'ELEC-0005'],
    candidates: ['Copper_cable_5G16.JPG', 'Copper_wire,_1_mm_thick,_5.5_cm_long.jpg'],
  },
  {
    skus: ['ELEC-0002', 'ELEC-0006'],
    candidates: ['Electric_guide_3×2.5_mm.jpg', 'Power_control_cables.jpg', 'Copper_cable_5G16.JPG'],
  },
  {
    skus: ['ELEC-0003', 'ELEC-0007'],
    candidates: ['Power_control_cables.jpg', 'Copper_cable_5G16.JPG'],
  },
  {
    skus: ['ELEC-0004', 'ELEC-0008'],
    candidates: ['Miccable.jpg', 'Copper_cable_5G16.JPG'],
  },
  {
    skus: ['ELEC-0021', 'ELEC-0024', 'ELEC-0027'],
    candidates: ['Circuit_breaker_2_pole_on_DIN_rail.JPG', 'Miniature_circuit_breaker.png'],
  },
  {
    skus: ['ELEC-0101', 'ELEC-0102', 'ELEC-0103', 'ELEC-0108'],
    candidates: ['ENSTO_main_earthing_block_of_terminals.JPG', 'Duct_cable_terminal.JPG'],
  },
  {
    skus: ['ELEC-0104', 'ELEC-0105', 'ELEC-0106', 'ELEC-0110'],
    candidates: ['Duct_cable_terminal.JPG', 'ENSTO_main_earthing_block_of_terminals.JPG', 'Digital_universal_multimeter_(ubt).jpeg'],
  },
  {
    skus: ['ELEC-0109'],
    candidates: ['Copper_cable_5G16.JPG', 'Copper_wire,_1_mm_thick,_5.5_cm_long.jpg'],
  },
  {
    skus: ['ELEC-0118', 'ELEC-0119'],
    candidates: ['Electric_insulated_screwdriver_653-022.JPG', 'Screwdriver_set.jpg'],
  },
  {
    skus: ['ELEC-0172', 'ELEC-0180'],
    candidates: ['12V_VRLA_Battery.jpg', 'VRLA_Valve-Regulated-Lead-Acid-Batteries_82645.jpg', 'Lead-acid_battery.jpg'],
  },
  {
    skus: ['ELEC-0173'],
    candidates: ['VRLA_Valve-Regulated-Lead-Acid-Batteries_82645.jpg', '12V_VRLA_Battery.jpg', 'Lead-acid_battery.jpg'],
  },
];

const HEADERS = {
  'User-Agent': 'VoltEcommerceBot/1.0 (https://volt.local; electrical-catalog-enrichment)',
  Accept: 'application/json,image/*,*/*',
};

async function fetchWithRetry(url, attempts = 4) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.ok) return res;
      if (res.status === 429 || res.status >= 500) {
        await sleep(1200 * (i + 1));
        continue;
      }
      throw new Error(`HTTP ${res.status} for ${url}`);
    } catch (err) {
      lastErr = err;
      await sleep(1000 * (i + 1));
    }
  }
  throw lastErr;
}

function isValidBitmap(buf, ext) {
  if (!buf || buf.length < 1500) return false;
  if (ext === 'jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  return false;
}

async function resolveAndDownload(fileTitle) {
  const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    `File:${fileTitle}`
  )}&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&format=json`;
  const res = await fetchWithRetry(apiUrl);
  const json = await res.json();
  const pages = Object.values(json?.query?.pages || {});
  const page = pages[0];
  if (!page || page.missing !== undefined || !page.imageinfo?.[0]) {
    throw new Error(`Missing on Commons: File:${fileTitle}`);
  }
  const info = page.imageinfo[0];
  const downloadUrl = info.thumburl || info.url;
  const mime = (info.mime || '').toLowerCase();
  const ext = mime.includes('png') ? 'png' : 'jpg';
  await sleep(350);
  const imgRes = await fetchWithRetry(downloadUrl);
  const ab = await imgRes.arrayBuffer();
  const buf = Buffer.from(ab);
  if (!isValidBitmap(buf, ext)) {
    throw new Error(`Invalid bitmap (${mime}, ${buf.length} bytes) for File:${fileTitle}`);
  }
  const canonicalTitle = (page.title || `File:${fileTitle}`).replace(/\s+/g, '_');
  const sourceUrl = `https://commons.wikimedia.org/wiki/${encodeURIComponent(canonicalTitle).replace(/%2F/g, '/')}`;
  return { buf, ext, sourceUrl, bytes: buf.length, title: canonicalTitle };
}

function escapeSql(s) {
  return String(s).replace(/'/g, "''");
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQ = true;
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

function formatCsvField(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function main() {
  const cache = new Map();
  const skuUpdates = new Map();

  for (const group of OVERRIDE_GROUPS) {
    let resolved = null;
    for (const candidate of group.candidates) {
      if (cache.has(candidate)) {
        resolved = cache.get(candidate);
        break;
      }
      try {
        await sleep(350);
        resolved = await resolveAndDownload(candidate);
        cache.set(candidate, resolved);
        break;
      } catch (err) {
        console.warn(`Candidate failed (${candidate}): ${err.message}`);
      }
    }
    if (!resolved) {
      throw new Error(`All candidates failed for SKUs: ${group.skus.join(', ')}`);
    }

    for (const sku of group.skus) {
      const targetName = `${sku}.${resolved.ext}`;
      const targetPath = path.join(PHOTOS_DIR, targetName);
      const otherExt = resolved.ext === 'jpg' ? 'png' : 'jpg';
      const stalePath = path.join(PHOTOS_DIR, `${sku}.${otherExt}`);
      await fs.writeFile(targetPath, resolved.buf);
      try {
        await fs.unlink(stalePath);
      } catch {
        // ignore if stale file does not exist
      }
      skuUpdates.set(sku, {
        url: `/product-photos/${targetName}`,
        storagePath: `public/product-photos/${targetName}`,
        sourceUrl: resolved.sourceUrl,
        title: resolved.title,
        bytes: resolved.bytes,
      });
      console.log(`Updated ${sku} -> ${targetName} (${resolved.bytes} bytes, ${resolved.title})`);
    }
  }

  // Update insert_reference_images.sql
  const sqlRaw = await fs.readFile(SQL_PATH, 'utf8');
  const sqlLines = sqlRaw.split(/\r?\n/);
  let sqlUpdatedCount = 0;
  const nextSqlLines = sqlLines.map((line) => {
    const m = line.match(/^\s*\(\(select id from products where sku='(ELEC-\d+)'\),\s*'[^']*',\s*'[^']*',\s*('(?:[^']|'')*'),\s*(\d+),\s*'[^']*',\s*'([^']*)',\s*'([^']*)'\)(,?)\s*$/);
    if (!m) return line;
    const [, sku, altSql, sortOrder, verif, usage, trailingComma] = m;
    const upd = skuUpdates.get(sku);
    if (!upd) return line;
    sqlUpdatedCount++;
    return `  ((select id from products where sku='${sku}'), '${escapeSql(upd.url)}', '${escapeSql(upd.storagePath)}', ${altSql}, ${sortOrder}, '${escapeSql(upd.sourceUrl)}', '${verif}', '${usage}')${trailingComma}`;
  });
  await fs.writeFile(SQL_PATH, nextSqlLines.join('\n'), 'utf8');

  // Update enrichment_report.csv
  const csvRaw = await fs.readFile(REPORT_PATH, 'utf8');
  const csvLines = csvRaw.split(/\r?\n/);
  let csvUpdatedCount = 0;
  const nextCsvLines = csvLines.map((line, idx) => {
    if (idx === 0 || !line.trim()) return line;
    const cols = parseCsvLine(line);
    const sku = cols[0];
    const upd = skuUpdates.get(sku);
    if (!upd) return line;
    cols[4] = upd.url;
    cols[5] = upd.sourceUrl;
    csvUpdatedCount++;
    return cols.map(formatCsvField).join(',');
  });
  await fs.writeFile(REPORT_PATH, nextCsvLines.join('\n'), 'utf8');

  console.log(`\nDone. SKUs overridden: ${skuUpdates.size}, SQL rows updated: ${sqlUpdatedCount}, CSV rows updated: ${csvUpdatedCount}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
