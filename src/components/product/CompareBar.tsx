'use client';

import Link from 'next/link';
import { GitCompareArrows, X } from 'lucide-react';
import { formatINR } from '@/lib/pricing';
import { useCompareStore } from '@/stores/compareStore';

export function CompareBar() {
  const { items, isOpen, setOpen, removeItem, clear } = useCompareStore();

  if (items.length === 0) return null;

  return (
    <>
      <div className="fixed bottom-16 md:bottom-4 left-4 z-40 flex items-center gap-2 rounded-2xl border border-volt-navy/20 bg-volt-navy px-4 py-2.5 text-white shadow-xl">
        <GitCompareArrows className="h-4 w-4 text-volt-orange" />
        <span className="text-xs font-semibold">Compare ({items.length}/4)</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg bg-volt-orange px-2.5 py-1 text-xs font-semibold text-white hover:bg-volt-orange-hover transition"
        >
          Compare Now
        </button>
        <button
          type="button"
          onClick={clear}
          aria-label="Clear compare list"
          className="text-slate-300 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Compare products"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-volt-navy px-6 py-4 text-white">
              <h3 className="font-display text-lg font-bold">Product Comparison</h3>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close comparison">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-x-auto p-6">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-2 pr-4 font-semibold text-slate-500">Attribute</th>
                    {items.map((p) => (
                      <th key={p.id} className="min-w-[160px] py-2 px-3 font-semibold text-volt-navy">
                        <div className="flex items-start justify-between gap-2">
                          <Link href={`/product/${p.slug}`} onClick={() => setOpen(false)} className="hover:text-volt-orange">
                            {p.name}
                          </Link>
                          <button type="button" onClick={() => removeItem(p.id)} className="text-slate-400 hover:text-red-500">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">SKU</td>
                    {items.map((p) => <td key={p.id} className="py-2.5 px-3 font-mono">{p.sku}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Brand</td>
                    {items.map((p) => <td key={p.id} className="py-2.5 px-3">{p.brand || 'Not specified'}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Category</td>
                    {items.map((p) => <td key={p.id} className="py-2.5 px-3">{p.category?.name || 'Electrical'}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Price</td>
                    {items.map((p) => <td key={p.id} className="py-2.5 px-3 font-bold text-volt-navy">{formatINR(p.price)}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Stock</td>
                    {items.map((p) => (
                      <td key={p.id} className="py-2.5 px-3">
                        {p.stock_qty > 0 ? `${p.stock_qty} available` : 'Out of stock'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Unit</td>
                    {items.map((p) => <td key={p.id} className="py-2.5 px-3">{p.unit || 'Not specified'}</td>)}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
