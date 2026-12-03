'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Headphones,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
  Truck,
  Zap,
} from 'lucide-react';
import { formatINR } from '@/lib/pricing';
import { useUiStore } from '@/stores/uiStore';
import type { BusinessSettings } from '@/types/store';

interface StoreFooterProps {
  businessSettings: BusinessSettings | null;
}

function cleanDisplaySetting(val: string | null | undefined, fallback: string): string {
  if (!val || val.startsWith('[ADD ')) return fallback;
  return val;
}

export function StoreFooter({ businessSettings }: StoreFooterProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const businessName = businessSettings?.business_name || 'VOLT Electricals';
  const tagline = businessSettings?.tagline || 'Powering a Brighter Tomorrow';
  const phone = cleanDisplaySetting(businessSettings?.phone, 'Configure phone in Admin Settings');
  const emailContact = cleanDisplaySetting(businessSettings?.email, 'Configure email in Admin Settings');
  const whatsappRaw = businessSettings?.whatsapp && !businessSettings.whatsapp.startsWith('[ADD ')
    ? businessSettings.whatsapp.replace(/[^0-9]/g, '')
    : '';
  const freeThreshold = businessSettings?.free_shipping_threshold ?? 1999;

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribing(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        pushToast({ title: 'Subscription failed', description: data.error, variant: 'error' });
        return;
      }
      setEmail('');
      pushToast({ title: 'Subscribed!', description: 'You will receive VOLT updates and deals.', variant: 'success' });
    } catch {
      pushToast({ title: 'Unable to subscribe right now', variant: 'error' });
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <footer className="mt-14 pb-16 md:pb-0">
      {/* Service Benefits Navy Strip (matching reference image) */}
      <div className="bg-volt-navy text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-volt-orange/40 bg-volt-orange/10 text-volt-orange">
              <Truck className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-sm font-bold">Free Delivery</p>
              <p className="text-xs text-slate-300">Orders above {formatINR(freeThreshold)}</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-volt-orange/40 bg-volt-orange/10 text-volt-orange">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-sm font-bold">Secure Payments</p>
              <p className="text-xs text-slate-300">UPI, Cards, Netbanking &amp; COD</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-volt-orange/40 bg-volt-orange/10 text-volt-orange">
              <Headphones className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-sm font-bold">Expert Support</p>
              <p className="text-xs text-slate-300">9 AM – 9 PM Technical Help</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-volt-orange/40 bg-volt-orange/10 text-volt-orange">
              <RotateCcw className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-sm font-bold">GST Tax Invoices</p>
              <p className="text-xs text-slate-300">Retail &amp; B2B Wholesale Ready</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main White / Slate Footer */}
      <div className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Newsletter */}
          <div className="lg:col-span-4">
            <h3 className="font-display text-base font-bold text-volt-navy">Stay Updated</h3>
            <p className="mt-1 text-xs text-slate-500">
              Get the latest electrical product arrivals, trade offers, and stock updates.
            </p>
            <form onSubmit={handleSubscribe} className="mt-3.5 flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                aria-label="Newsletter email address"
                className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-volt-orange focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="rounded-lg bg-volt-orange px-4 py-2 text-sm font-semibold text-white hover:bg-volt-orange-hover transition disabled:opacity-50"
              >
                {subscribing ? '...' : 'Subscribe'}
              </button>
            </form>
          </div>

          {/* Center Brand */}
          <div className="lg:col-span-3 flex flex-col items-start lg:items-center lg:text-center">
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-volt-orange/10 text-volt-orange">
                <Zap className="h-5 w-5 fill-current" />
              </span>
              <span className="font-display text-2xl font-extrabold text-volt-navy">VOLT</span>
            </Link>
            <p className="mt-2 text-xs text-slate-500 max-w-xs">{tagline}</p>
          </div>

          {/* Quick Links & Policies */}
          <div className="grid grid-cols-2 gap-6 lg:col-span-3">
            <div>
              <h4 className="font-display text-xs font-bold uppercase tracking-wider text-volt-navy">
                Quick Links
              </h4>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                <li><Link href="/" className="hover:text-volt-orange transition">Home</Link></li>
                <li><Link href="/products" className="hover:text-volt-orange transition">Shop Catalog</Link></li>
                <li><Link href="/wholesale" className="hover:text-volt-orange transition">Wholesale B2B</Link></li>
                <li><Link href="/track-order" className="hover:text-volt-orange transition">Track Order</Link></li>
                <li><Link href="/contact" className="hover:text-volt-orange transition">Contact Us</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-display text-xs font-bold uppercase tracking-wider text-volt-navy">
                Policies
              </h4>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                <li><Link href="/help#terms" className="hover:text-volt-orange transition">Terms &amp; Conditions</Link></li>
                <li><Link href="/help#privacy" className="hover:text-volt-orange transition">Privacy Policy</Link></li>
                <li><Link href="/help#shipping" className="hover:text-volt-orange transition">Shipping Policy</Link></li>
                <li><Link href="/help#returns" className="hover:text-volt-orange transition">Return Policy</Link></li>
              </ul>
            </div>
          </div>

          {/* Customer Care */}
          <div className="lg:col-span-2">
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-volt-navy">
              Customer Care
            </h4>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <Phone className="h-4 w-4 text-volt-orange shrink-0 mt-0.5" />
                <span>{phone}</span>
              </li>
              <li className="flex items-start gap-2">
                <Mail className="h-4 w-4 text-volt-orange shrink-0 mt-0.5" />
                <span className="break-all">{emailContact}</span>
              </li>
              <li>
                {whatsappRaw ? (
                  <a
                    href={`https://wa.me/${whatsappRaw}?text=${encodeURIComponent('Hello VOLT team, I have an enquiry about electrical products.')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp Support
                  </a>
                ) : (
                  <Link href="/contact" className="inline-flex items-center gap-1.5 font-semibold text-volt-navy hover:text-volt-orange">
                    <MessageCircle className="h-4 w-4 text-volt-orange" />
                    Contact Support
                  </Link>
                )}
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Navy Copyright Bar */}
      <div className="bg-volt-deep text-slate-300 text-xs">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2 px-4 py-3.5 sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} {businessName}. All rights reserved.</p>
          <p className="flex items-center gap-1">
            Made with <Zap className="h-3.5 w-3.5 text-volt-orange fill-current" /> for a brighter India
          </p>
        </div>
      </div>
    </footer>
  );
}
