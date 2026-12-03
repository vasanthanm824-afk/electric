import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

function loadEnv() {
  const envPath = path.join(process.cwd(), '.env');
  const raw = fs.readFileSync(envPath, 'utf8');
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    env[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  return env;
}

function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function main() {
  const env = loadEnv();
  const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);

  const { data, error } = await sb
    .from('products')
    .select('id, sku, name, brand, model_number, category:categories(name), product_images(url)')
    .order('sku', { ascending: true });

  if (error) {
    console.error('Supabase inventory query failed:', error);
    process.exit(1);
  }

  const lines = [
    'Product ID,SKU,Product Name,Category,Existing Brand,Model Number,Existing Image URL',
    ...(data ?? []).map((p) =>
      [
        csvCell(p.id),
        csvCell(p.sku),
        csvCell(p.name),
        csvCell(p.category?.name ?? ''),
        csvCell(p.brand ?? 'BRAND VERIFICATION REQUIRED'),
        csvCell(p.model_number ?? ''),
        csvCell(p.product_images?.[0]?.url ?? ''),
      ].join(','),
    ),
  ];

  const outPath = path.join(process.cwd(), 'supabase', 'inventory_200.csv');
  fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
  console.log(`Exported ${data?.length ?? 0} live DB rows to supabase/inventory_200.csv`);
}

main();
