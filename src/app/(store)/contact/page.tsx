import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import type { BusinessSettings } from '@/types/store';

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const supabase = await createClient();
  const { data } = await supabase.from('business_settings').select('*').eq('id', 1).maybeSingle();
  const biz = (data as BusinessSettings | null) ?? null;

  const clean = (v?: string | null) => (v && !v.startsWith('[ADD ') ? v : 'Configure in Admin → Settings');
  const wa = biz?.whatsapp && !biz.whatsapp.startsWith('[ADD ') ? biz.whatsapp.replace(/[^0-9]/g, '') : '';

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-card space-y-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-volt-navy">
            Contact {biz?.business_name || 'VOLT Electricals'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Retail orders, technical product enquiries, and B2B electrical supply support.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-sm">
          <div className="rounded-xl border border-slate-200 p-4 flex items-start gap-3">
            <Phone className="h-5 w-5 text-volt-orange shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-volt-navy">Phone</p>
              <p className="text-slate-600 text-xs mt-1">{clean(biz?.phone)}</p>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 flex items-start gap-3">
            <Mail className="h-5 w-5 text-volt-orange shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-volt-navy">Email</p>
              <p className="text-slate-600 text-xs mt-1">{clean(biz?.email)}</p>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 flex items-start gap-3 sm:col-span-2">
            <MapPin className="h-5 w-5 text-volt-orange shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-volt-navy">Registered Office / Store</p>
              <p className="text-slate-600 text-xs mt-1">{clean(biz?.address)}</p>
              <p className="text-slate-500 text-xs mt-0.5 font-mono">GSTIN: {clean(biz?.gstin)}</p>
            </div>
          </div>
        </div>

        {wa && (
          <a
            href={`https://wa.me/${wa}?text=${encodeURIComponent('Hello VOLT team, I would like assistance.')}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition"
          >
            <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
