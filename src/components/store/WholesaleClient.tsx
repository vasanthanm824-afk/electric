'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  Building2,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  Plus,
  ShoppingCart,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { useCart } from '@/hooks/useCart';
import { formatINR } from '@/lib/pricing';
import { useUiStore } from '@/stores/uiStore';
import type {
  ProductWithDetails,
  Quotation,
  QuotationItem,
  WholesaleApplication,
  WholesaleTier,
} from '@/types/store';

export interface WholesaleCatalogRow {
  product: ProductWithDetails;
  wholesaleUnitPrice: number;
  minOrderQty: number;
}

interface WholesaleClientProps {
  application: WholesaleApplication | null;
  tier: WholesaleTier | null;
  catalogRows: WholesaleCatalogRow[];
  quotations: Array<Quotation & { quotation_items: QuotationItem[] }>;
}

export function WholesaleClient({
  application: initialApp,
  tier,
  catalogRows,
  quotations: initialQuotes,
}: WholesaleClientProps) {
  const { user } = useAuth();
  const { addItem } = useCart();
  const pushToast = useUiStore((s) => s.pushToast);

  const [application, setApplication] = useState<WholesaleApplication | null>(initialApp);
  const [quotations, setQuotations] = useState(initialQuotes);

  const [businessName, setBusinessName] = useState(initialApp?.business_name ?? '');
  const [gstin, setGstin] = useState(initialApp?.gstin ?? '');
  const [address, setAddress] = useState(initialApp?.address ?? '');
  const [city, setCity] = useState(initialApp?.city ?? '');
  const [stateName, setStateName] = useState(initialApp?.state ?? 'Maharashtra');
  const [pincode, setPincode] = useState(initialApp?.pincode ?? '');
  const [contactName, setContactName] = useState(initialApp?.contact_name ?? '');
  const [phone, setPhone] = useState(initialApp?.phone ?? '');
  const [email, setEmail] = useState(initialApp?.email ?? '');
  const [notes, setNotes] = useState(initialApp?.notes ?? '');
  const [submitting, setSubmitting] = useState(false);

  // Bulk Order / RFQ builder
  const [skuSearch, setSkuSearch] = useState('');
  const [bulkLines, setBulkLines] = useState<Array<{ row: WholesaleCatalogRow; qty: number }>>([]);
  const [rfqNotes, setRfqNotes] = useState('');
  const [submittingRfq, setSubmittingRfq] = useState(false);

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/wholesale/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_name: businessName,
          gstin,
          address,
          city,
          state: stateName,
          pincode,
          contact_name: contactName,
          phone,
          email,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ title: 'Application error', description: data.error, variant: 'error' });
        return;
      }
      setApplication(data.application);
      pushToast({ title: 'Wholesale application submitted!', variant: 'success' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      const skuMap = new Map(catalogRows.map((r) => [r.product.sku.toUpperCase(), r]));
      const nextLines: Array<{ row: WholesaleCatalogRow; qty: number }> = [];
      let unmatched = 0;

      for (const r of rows) {
        const rawSku = String(r.SKU ?? r.sku ?? r.Sku ?? '').trim().toUpperCase();
        const rawQty = Number(r.Quantity ?? r.quantity ?? r.QTY ?? r.qty ?? 0);
        const match = skuMap.get(rawSku);
        if (match && rawQty > 0) {
          nextLines.push({ row: match, qty: Math.max(match.minOrderQty, Math.floor(rawQty)) });
        } else if (rawSku) {
          unmatched++;
        }
      }

      setBulkLines(nextLines);
      pushToast({
        title: `Loaded ${nextLines.length} SKUs from ${file.name}`,
        description: unmatched > 0 ? `${unmatched} SKU(s) could not be matched.` : undefined,
        variant: 'info',
      });
    } catch {
      pushToast({ title: 'Could not parse spreadsheet', variant: 'error' });
    }
  };

  const handleSubmitRfq = async () => {
    if (bulkLines.length === 0) return;
    setSubmittingRfq(true);
    try {
      const res = await fetch('/api/wholesale/rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_notes: rfqNotes,
          items: bulkLines.map((l) => ({ product_id: l.row.product.id, quantity: l.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ title: 'RFQ failed', description: data.error, variant: 'error' });
        return;
      }
      setQuotations((prev) => [{ ...data.quotation, quotation_items: [] }, ...prev]);
      setBulkLines([]);
      setRfqNotes('');
      pushToast({ title: `Quote ${data.quotation.quote_number} requested!`, variant: 'success' });
    } finally {
      setSubmittingRfq(false);
    }
  };

  const handleConvertQuote = async (quoteId: string) => {
    const res = await fetch('/api/wholesale/convert-quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quotation_id: quoteId }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: 'Conversion failed', description: data.error, variant: 'error' });
      return;
    }
    setQuotations((prev) =>
      prev.map((q) => (q.id === quoteId ? { ...q, status: 'converted' } : q)),
    );
    pushToast({ title: `Order ${data.order.order_number} created from quote!`, variant: 'success' });
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-card space-y-4">
          <Building2 className="mx-auto h-12 w-12 text-volt-orange" />
          <h1 className="font-display text-3xl font-extrabold text-volt-navy">
            VOLT Wholesale &amp; B2B Portal
          </h1>
          <p className="text-sm text-slate-600">
            Contractors, dealers, and regional distributors get tiered pricing, MOQ bulk ordering, CSV/Excel uploads, and formal GST quotations.
          </p>
          <Link
            href="/login?next=/wholesale"
            className="inline-block rounded-xl bg-volt-orange px-6 py-3 text-sm font-bold text-white hover:bg-volt-orange-hover"
          >
            Sign In / Register to Apply
          </Link>
        </div>
      </div>
    );
  }

  const isApproved = application?.status === 'approved';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Banner */}
      <div className="rounded-2xl bg-volt-navy p-6 sm:p-8 text-white shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-volt-orange/20 px-3 py-1 text-xs font-bold text-amber-300">
            <Building2 className="h-3.5 w-3.5" /> VOLT B2B Trade Desk
          </span>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold">
            Wholesale Ordering &amp; Quotations
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            Wholesale pricing is strictly isolated server-side and unlocked only upon administrator approval.
          </p>
        </div>

        {application && (
          <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-xs">
            <p className="text-slate-300">Application Status</p>
            <div className="mt-1 flex items-center gap-2 font-display text-base font-bold uppercase">
              {application.status === 'approved' && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
              {application.status === 'pending' && <Clock className="h-5 w-5 text-amber-400" />}
              {(application.status === 'rejected' || application.status === 'suspended') && (
                <XCircle className="h-5 w-5 text-red-400" />
              )}
              <span>{application.status}</span>
            </div>
            {tier && <p className="text-amber-300 mt-0.5">Tier: {tier.name} ({tier.discount_percent}% trade discount)</p>}
            {application.rejection_reason && (
              <p className="text-red-300 mt-1">Note: {application.rejection_reason}</p>
            )}
          </div>
        )}
      </div>

      {/* Registration Form when not approved */}
      {!isApproved && (
        <form onSubmit={handleApply} className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-card space-y-5">
          <h2 className="font-display text-xl font-bold text-volt-navy">
            {application ? 'Update Wholesale Application' : 'Apply for Wholesale Account'}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="volt-label">Business / Firm Name</label>
              <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="volt-input" />
            </div>
            <div>
              <label className="volt-label">15-Character GSTIN</label>
              <input required pattern="[0-9A-Za-z]{15}" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="27ABCDE1234F1Z5" className="volt-input font-mono uppercase" />
            </div>
            <div>
              <label className="volt-label">Contact Person</label>
              <input required value={contactName} onChange={(e) => setContactName(e.target.value)} className="volt-input" />
            </div>
            <div>
              <label className="volt-label">Phone / WhatsApp</label>
              <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="volt-input" />
            </div>
            <div>
              <label className="volt-label">Business Email</label>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="volt-input" />
            </div>
            <div>
              <label className="volt-label">Street Address</label>
              <input required value={address} onChange={(e) => setAddress(e.target.value)} className="volt-input" />
            </div>
            <div>
              <label className="volt-label">City</label>
              <input required value={city} onChange={(e) => setCity(e.target.value)} className="volt-input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="volt-label">State</label>
                <input required value={stateName} onChange={(e) => setStateName(e.target.value)} className="volt-input" />
              </div>
              <div>
                <label className="volt-label">Pincode</label>
                <input required pattern="[0-9]{6}" value={pincode} onChange={(e) => setPincode(e.target.value)} className="volt-input" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="volt-label">Trade Notes / Expected Volume</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="volt-input" />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-volt-orange px-6 py-3 text-sm font-bold text-white hover:bg-volt-orange-hover"
          >
            {submitting ? 'Submitting...' : 'Submit Wholesale Application'}
          </button>
        </form>
      )}

      {/* Approved B2B Tools */}
      {isApproved && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Bulk Selector & CSV Upload */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-volt-navy">
                  Approved B2B Price Sheet ({catalogRows.length} SKUs)
                </h2>
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-volt-navy cursor-pointer hover:border-volt-orange">
                  <FileSpreadsheet className="h-4 w-4 text-volt-orange" />
                  <span>Upload CSV / XLSX (SKU, Quantity)</span>
                  <input type="file" accept=".csv,.xlsx,.xls" onChange={handleBulkFileUpload} className="hidden" />
                </label>
              </div>

              <input
                type="search"
                value={skuSearch}
                onChange={(e) => setSkuSearch(e.target.value)}
                placeholder="Search wholesale SKUs or product names..."
                className="volt-input text-xs"
              />

              <div className="max-h-96 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                {catalogRows
                  .filter((r) => {
                    const q = skuSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      r.product.sku.toLowerCase().includes(q) ||
                      r.product.name.toLowerCase().includes(q)
                    );
                  })
                  .slice(0, 50)
                  .map((row) => (
                    <div key={row.product.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-volt-navy truncate">{row.product.name}</p>
                        <p className="text-slate-500 font-mono">
                          {row.product.sku} • MOQ: {row.minOrderQty} • Stock: {row.product.stock_qty}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <p className="font-display text-sm font-extrabold text-volt-orange">
                            {formatINR(row.wholesaleUnitPrice)}
                          </p>
                          <p className="text-[10px] text-slate-400 line-through">
                            Retail {formatINR(row.product.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setBulkLines((prev) =>
                              prev.some((l) => l.row.product.id === row.product.id)
                                ? prev
                                : [...prev, { row, qty: row.minOrderQty }],
                            )
                          }
                          className="rounded-lg bg-volt-navy px-2.5 py-1.5 text-white font-semibold hover:bg-volt-surface"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Bulk Cart & RFQ Submission + Quotations */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
              <h2 className="font-display text-lg font-bold text-volt-navy">
                Bulk Order / RFQ Basket ({bulkLines.length})
              </h2>

              {bulkLines.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Add SKUs from the left or upload a CSV/XLSX sheet to request a negotiated quote or add directly to cart.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {bulkLines.map((line) => (
                    <div key={line.row.product.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-volt-navy truncate">{line.row.product.name}</p>
                        <p className="font-mono text-slate-500">{line.row.product.sku}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          value={line.qty}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            setBulkLines((prev) =>
                              prev.map((l) =>
                                l.row.product.id === line.row.product.id ? { ...l, qty: val } : l,
                              ),
                            );
                          }}
                          className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs text-center"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBulkLines((prev) =>
                              prev.filter((l) => l.row.product.id !== line.row.product.id),
                            )
                          }
                          className="text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <textarea
                    rows={2}
                    value={rfqNotes}
                    onChange={(e) => setRfqNotes(e.target.value)}
                    placeholder="Delivery schedule or target pricing notes..."
                    className="volt-input text-xs"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={submittingRfq}
                      onClick={() => void handleSubmitRfq()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-volt-navy py-2.5 text-xs font-bold text-white hover:bg-volt-surface"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {submittingRfq ? 'Sending...' : 'Request Quote'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        for (const l of bulkLines) {
                          await addItem(l.row.product, l.qty);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-volt-orange py-2.5 text-xs font-bold text-white hover:bg-volt-orange-hover"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" /> Add All to Cart
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Quotations List */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-3">
              <h2 className="font-display text-lg font-bold text-volt-navy">My Quotations</h2>
              {quotations.length === 0 ? (
                <p className="text-xs text-slate-500">No quotations submitted yet.</p>
              ) : (
                quotations.map((q) => (
                  <div key={q.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-volt-navy">{q.quote_number}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold uppercase text-volt-navy">
                        {q.status}
                      </span>
                    </div>
                    {q.total > 0 && (
                      <p className="font-bold text-volt-orange">Quoted Total: {formatINR(q.total)}</p>
                    )}
                    {(q.status === 'quoted' || q.status === 'accepted') && (
                      <button
                        type="button"
                        onClick={() => void handleConvertQuote(q.id)}
                        className="mt-1 rounded-lg bg-volt-orange px-3 py-1.5 text-white font-bold hover:bg-volt-orange-hover"
                      >
                        Convert Quote to Order
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
