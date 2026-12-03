'use client';

import { useEffect, useState } from 'react';
import { formatINR } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { Quotation, QuotationItem } from '@/types/store';

export default function AdminQuotationsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [quotes, setQuotes] = useState<Array<Quotation & { quotation_items: QuotationItem[] }>>([]);
  const [prices, setPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    void supabase
      .from('quotations')
      .select('*, quotation_items(*)')
      .order('created_at', { ascending: false })
      .then(({ data }) =>
        setQuotes((data ?? []) as unknown as Array<Quotation & { quotation_items: QuotationItem[] }>),
      );
  }, []);

  const handleSendQuote = async (q: Quotation & { quotation_items: QuotationItem[] }) => {
    const itemsPayload = q.quotation_items.map((item) => ({
      id: item.id,
      requested_qty: item.requested_qty,
      quoted_unit_price: Number(prices[item.id] ?? item.quoted_unit_price ?? 0),
    }));

    const res = await fetch('/api/admin/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'quote_rfq',
        quotation_id: q.id,
        items: itemsPayload,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setQuotes((prev) => prev.map((x) => (x.id === q.id ? { ...x, ...data.quotation } : x)));
      pushToast({ title: `Quotation ${q.quote_number} sent`, variant: 'success' });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">B2B Quotations ({quotes.length})</h1>
      {quotes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-10 text-center text-sm text-slate-500">
          No B2B quotation requests yet.
        </div>
      ) : (
        quotes.map((q) => (
          <div key={q.id} className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-sm">{q.quote_number}</span>
              <span className="rounded-full bg-slate-100 dark:bg-volt-surface px-2.5 py-0.5 font-bold uppercase">{q.status}</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-volt-border">
              {q.quotation_items.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2 gap-3">
                  <span>{item.sku} — {item.product_name} × {item.requested_qty}</span>
                  <input
                    type="number"
                    placeholder="Unit price ₹"
                    value={prices[item.id] ?? (item.quoted_unit_price != null ? String(item.quoted_unit_price) : '')}
                    onChange={(e) => setPrices((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    className="volt-input w-32 text-xs py-1"
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="font-bold">Total: {formatINR(q.total)}</span>
              <button
                type="button"
                onClick={() => void handleSendQuote(q)}
                className="rounded-xl bg-volt-orange px-4 py-2 font-bold text-white"
              >
                Send Quoted Prices
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
