'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown, Edit, ExternalLink, ImageOff, Plus, Search } from 'lucide-react';
import { formatINR } from '@/lib/pricing';
import { useUiStore } from '@/stores/uiStore';
import type { Category, ProductWithDetails } from '@/types/store';

interface AdminProductsTableProps {
  initialProducts: ProductWithDetails[];
  categories: Category[];
}

const col = createColumnHelper<ProductWithDetails>();

export function AdminProductsTable({ initialProducts, categories }: AdminProductsTableProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const [products, setProducts] = useState(initialProducts);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [missingPhotoOnly, setMissingPhotoOnly] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [quickPrices, setQuickPrices] = useState<Record<string, string>>({});

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (catFilter !== 'all' && p.category_id !== catFilter) return false;
      if (missingPhotoOnly && p.product_images.filter((i) => !i.deleted_at).length > 0) return false;
      if (q) {
        const hay = `${p.sku} ${p.name} ${p.brand ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, statusFilter, catFilter, missingPhotoOnly]);

  const handleQuickPriceSave = async (product: ProductWithDetails) => {
    const raw = quickPrices[product.id];
    const num = Number(raw);
    if (Number.isNaN(num) || num < 0) return;
    const res = await fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'quick_price', product_id: product.id, price: num }),
    });
    if (res.ok) {
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, price: num } : p)));
      pushToast({ title: `Updated price for ${product.sku}`, variant: 'success' });
    } else {
      pushToast({ title: 'Price update failed', variant: 'error' });
    }
  };

  const handleBulkStatus = async (status: 'published' | 'draft' | 'archived') => {
    const ids = Object.keys(selectedIds).filter((k) => selectedIds[k]);
    if (ids.length === 0) return;
    const res = await fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bulk_status', ids, status }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((p) =>
          ids.includes(p.id) ? { ...p, status, is_active: status === 'published' } : p,
        ),
      );
      setSelectedIds({});
      pushToast({ title: `Updated ${ids.length} products to ${status}`, variant: 'success' });
    }
  };

  const columns = useMemo(
    () => [
      col.display({
        id: 'select',
        header: () => (
          <input
            type="checkbox"
            onChange={(e) => {
              const checked = e.target.checked;
              const next: Record<string, boolean> = {};
              if (checked) filteredData.forEach((p) => { next[p.id] = true; });
              setSelectedIds(next);
            }}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={Boolean(selectedIds[row.original.id])}
            onChange={(e) =>
              setSelectedIds((prev) => ({ ...prev, [row.original.id]: e.target.checked }))
            }
          />
        ),
      }),
      col.accessor('sku', {
        header: 'SKU',
        cell: (info) => <span className="font-mono font-bold text-xs">{info.getValue()}</span>,
      }),
      col.display({
        id: 'photo',
        header: 'Photo',
        cell: ({ row }) => {
          const img = row.original.product_images.find((i) => !i.deleted_at);
          return img ? (
            <img src={img.url} alt={row.original.name} className="h-10 w-10 rounded-lg border border-slate-200 bg-white object-contain p-0.5" />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-amber-400 bg-amber-50 text-amber-600">
              <ImageOff className="h-4 w-4" />
            </span>
          );
        },
      }),
      col.accessor('name', {
        header: 'Product Name',
        cell: ({ row }) => (
          <div className="max-w-xs">
            <Link href={`/admin/products/${row.original.id}`} className="font-semibold hover:text-volt-orange line-clamp-1">
              {row.original.name}
            </Link>
            <p className="text-[11px] text-slate-500">
              {row.original.brand || 'No Brand'} • {row.original.category?.name}
            </p>
          </div>
        ),
      }),
      col.accessor('price', {
        header: 'Selling Price',
        cell: ({ row }) => {
          const val = quickPrices[row.original.id] ?? (row.original.price !== null ? String(row.original.price) : '');
          return (
            <div className="flex items-center gap-1">
              <input
                type="number"
                value={val}
                onChange={(e) =>
                  setQuickPrices((prev) => ({ ...prev, [row.original.id]: e.target.value }))
                }
                className="w-20 rounded border border-slate-300 dark:border-volt-border bg-transparent px-2 py-1 text-xs"
              />
              {quickPrices[row.original.id] !== undefined && (
                <button
                  type="button"
                  onClick={() => void handleQuickPriceSave(row.original)}
                  className="rounded bg-volt-orange px-2 py-1 text-[10px] font-bold text-white"
                >
                  Save
                </button>
              )}
            </div>
          );
        },
      }),
      col.accessor('stock_qty', {
        header: 'Stock',
        cell: ({ row }) => (
          <span
            className={`font-mono text-xs font-bold ${
              row.original.stock_qty <= 0
                ? 'text-red-500'
                : row.original.stock_qty <= row.original.low_stock_threshold
                  ? 'text-amber-500'
                  : 'text-emerald-600'
            }`}
          >
            {row.original.stock_qty}
          </span>
        ),
      }),
      col.accessor('status', {
        header: 'Status',
        cell: (info) => (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              info.getValue() === 'published'
                ? 'bg-emerald-100 text-emerald-800'
                : info.getValue() === 'draft'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-200 text-slate-700'
            }`}
          >
            {info.getValue()}
          </span>
        ),
      }),
      col.display({
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Link
              href={`/admin/products/${row.original.id}`}
              className="rounded-lg border border-slate-300 dark:border-volt-border p-1.5 hover:border-volt-orange"
              title="Edit Product"
            >
              <Edit className="h-3.5 w-3.5" />
            </Link>
            {row.original.status === 'published' && (
              <Link
                href={`/product/${row.original.slug}`}
                target="_blank"
                className="rounded-lg border border-slate-300 dark:border-volt-border p-1.5 hover:border-volt-orange"
                title="View on Storefront"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        ),
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredData, selectedIds, quickPrices],
  );

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 25 } },
  });

  const selectedCount = Object.values(selectedIds).filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Products ({filteredData.length})</h1>
          <p className="text-xs text-slate-500">
            Click any product to edit details, specs, wholesale pricing, or 3D/AR models.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-volt-orange px-4 py-2 text-xs font-bold text-white hover:bg-volt-orange-hover"
        >
          <Plus className="h-4 w-4" /> New Product
        </Link>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU, name, brand..."
            className="volt-input pl-9 py-2 text-xs"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-volt-border bg-transparent px-3 py-2 text-xs"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-volt-border bg-transparent px-3 py-2 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={missingPhotoOnly}
            onChange={(e) => setMissingPhotoOnly(e.target.checked)}
          />
          <span>Missing Photos</span>
        </label>
      </div>

      {selectedCount > 0 && (
        <div className="flex items-center gap-3 rounded-xl bg-volt-navy px-4 py-2.5 text-xs text-white">
          <span>{selectedCount} selected</span>
          <button type="button" onClick={() => void handleBulkStatus('published')} className="rounded bg-emerald-600 px-2.5 py-1 font-bold">
            Publish
          </button>
          <button type="button" onClick={() => void handleBulkStatus('draft')} className="rounded bg-amber-600 px-2.5 py-1 font-bold">
            Set Draft
          </button>
          <button type="button" onClick={() => void handleBulkStatus('archived')} className="rounded bg-slate-600 px-2.5 py-1 font-bold">
            Archive
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-volt-border bg-slate-50 dark:bg-volt-surface">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className="py-3 px-3 font-bold cursor-pointer select-none"
                  >
                    <span className="inline-flex items-center gap-1">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getCanSort() && <ArrowUpDown className="h-3 w-3 opacity-40" />}
                    </span>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-volt-border">
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/80 dark:hover:bg-volt-surface/50">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="py-2.5 px-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">
          Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} ({formatINR(0).slice(0, 0)}{filteredData.length} items)
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
            className="rounded-lg border border-slate-300 dark:border-volt-border px-3 py-1.5 disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
            className="rounded-lg border border-slate-300 dark:border-volt-border px-3 py-1.5 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
