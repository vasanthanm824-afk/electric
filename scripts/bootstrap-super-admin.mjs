import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const p = path.resolve(process.cwd(), file);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx === -1) continue;
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

loadEnv();

const email = process.argv[2];
if (!email) {
  console.error('Usage: node scripts/bootstrap-super-admin.mjs <user-email>');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

const { data: listData, error: listErr } = await supabase.auth.admin.listUsers();
if (listErr) throw listErr;

const user = listData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
if (!user) {
  console.error(`No Supabase Auth user found with email ${email}. Register first, then re-run.`);
  process.exit(1);
}

await supabase.from('profiles').upsert({ id: user.id, role: 'admin' }, { onConflict: 'id' });
const { error: roleErr } = await supabase
  .from('user_roles')
  .upsert({ user_id: user.id, role_key: 'super_admin', is_active: true }, { onConflict: 'user_id' });

if (roleErr) throw roleErr;
console.log(`Super Admin role assigned to ${email} (${user.id})`);
