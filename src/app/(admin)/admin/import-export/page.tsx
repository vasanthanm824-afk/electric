'use client';

import { useState, type ChangeEvent } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';

interface ParsedImportRow {
  sku: string;
  name: string;
  category: string;
  brand?: string | null;
  unit?: string | null;
  hsn_code?: string | null;
  purchase_price?: number | null;
  mrp?: number | null;
  price?: number | null;
  stock_qty?: number | null;
  description?: string | null;
  status?: 'draft' | 'published' | 'archived';
}

export default function AdminImportExportPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [filename, setFilename] = useState('');
  const [previewRows, setPreviewRows] = useState<ParsedImportRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    inserted: number;
    updated: number;
    skipped: number;
    errors: Array<{ row_number: number; sku: string; error_message: string }>;
  } | null>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    setResult(null);

    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

    const mapped: ParsedImportRow[] = raw.map((r) => ({
      sku: String(r.SKU ?? r.sku ?? '').trim(),
      name: String(r.Name ?? r.name ?? r['Product Name'] ?? '').trim(),
      category: String(r.Category ?? r.category ?? '').trim(),
      brand: r.Brand || r.brand ? String(r.Brand ?? r.brand).trim() : null,
      unit: r.Unit || r.unit ? String(r.Unit ?? r.unit).trim() : null,
      hsn_code: r['HSN Code'] || r.hsn_code ? String(r['HSN Code'] ?? r.hsn_code).trim() : null,
      purchase_price: r['Purchase Price'] != null || r.purchase_price != null ? Number(r['Purchase Price'] ?? r.purchase_price) : null,
      mrp: r.MRP != null || r.mrp != null ? Number(r.MRP ?? r.mrp) : null,
      price: r['Retail Price'] != null || r.price != null ? Number(r['Retail Price'] ?? r.price) : null,
      stock_qty: r['Current Stock'] != null || r.stock_qty != null ? Number(r['Current Stock'] ?? r.stock_qty) : null,
      description: r.Description || r.description ? String(r.Description ?? r.description) : null,
      status: (['draft', 'published', 'archived'].includes(String(r.Status ?? r.status).toLowerCase())
        ? String(r.Status ?? r.status).toLowerCase()
        : undefined) as 'draft' | 'published' | 'archived' | undefined,
    }));
    setPreviewRows(mapped);
  };

  const handleApplyImport = async () => {
    if (previewRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch('/api/admin/import-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, rows: previewRows }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ title: 'Import failed', description: data.error, variant: 'error' });
        return;
      }
      setResult(data);
      pushToast({
        title: `Import done: ${data.inserted} new, ${data.updated} updated`,
        variant: 'success',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
        <FileSpreadsheet className="h-6 w-6 text-volt-orange" /> CSV / Excel Import &amp; Export
      </h1>

      {/* Export Buttons */}
      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-3">
        <h2 className="font-display text-base font-bold">Export Catalog &amp; Operations Data</h2>
        <div className="flex flex-wrap gap-3 text-xs">
          <a href="/api/admin/import-export?type=products" className="inline-flex items-center gap-1.5 rounded-xl bg-volt-navy px-4 py-2.5 font-bold text-white">
            <Download className="h-4 w-4" /> Export All Products (CSV)
          </a>
          <a href="/api/admin/import-export?type=inventory" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-volt-border px-4 py-2.5 font-bold">
            <Download className="h-4 w-4" /> Export Inventory (CSV)
          </a>
          <a href="/api/admin/import-export?type=orders" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-volt-border px-4 py-2.5 font-bold">
            <Download className="h-4 w-4" /> Export Orders (CSV)
          </a>
        </div>
      </div>

      {/* Import Workflow */}
      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Safe Catalog Import (Never Overwrites Images)</h2>
        <p className="text-xs text-slate-500">
          Matches products by <strong>SKU</strong>, flags duplicate SKUs &amp; invalid prices, and preserves existing product photos.
        </p>

        <label className="inline-flex items-center gap-2 rounded-xl bg-volt-orange px-5 py-2.5 text-xs font-bold text-white cursor-pointer hover:bg-volt-orange-hover">
          <Upload className="h-4 w-4" />
          <span>Select CSV or XLSX File</span>
          <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} className="hidden" />
        </label>

        {previewRows.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold">
                Preview: {previewRows.length} rows parsed from {filename}
              </p>
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleApplyImport()}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                {importing ? 'Importing...' : 'Confirm & Apply Import'}
              </button>
            </div>
            <div className="max-h-64 overflow-auto border border-slate-200 dark:border-volt-border rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-volt-surface border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Brand</th>
                    <th className="py-2 px-3">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.slice(0, 30).map((r, i) => (
                    <tr key={i}>
                      <td className="py-1.5 px-3 font-mono">{r.sku}</td>
                      <td className="py-1.5 px-3">{r.name}</td>
                      <td className="py-1.5 px-3">{r.category}</td>
                      <td className="py-1.5 px-3">{r.brand ?? '—'}</td>
                      <td className="py-1.5 px-3">{r.price ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 dark:bg-volt-surface p-4 text-xs space-y-2">
            <p className="font-bold">
              Result: {result.inserted} inserted • {result.updated} updated • {result.skipped} skipped • {result.errors.length} errors
            </p>
            {result.errors.length > 0 && (
              <ul className="list-disc pl-5 text-red-600 space-y-0.5">
                {result.errors.slice(0, 15).map((err, i) => (
                  <li key={i}>Row {err.row_number} ({err.sku}): {err.error_message}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
