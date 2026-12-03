'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import { Camera, CheckCircle2, ImageIcon, Star, Trash2, Upload } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import type { ProductWithDetails } from '@/types/store';

interface AdminImagesManagerProps {
  initialProducts: ProductWithDetails[];
}

export function AdminImagesManager({ initialProducts }: AdminImagesManagerProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const [products, setProducts] = useState(initialProducts);
  const [filterMode, setFilterMode] = useState<'all' | 'missing'>('all');
  const [search, setSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(initialProducts[0]?.id ?? '');
  const [uploading, setUploading] = useState(false);

  // Bulk SKU filename matcher
  const [bulkMatches, setBulkMatches] = useState<
    Array<{ file: File; matchedProduct: ProductWithDetails | null; status: 'pending' | 'uploaded' | 'error' }>
  >([]);

  const withPhotosCount = useMemo(
    () => products.filter((p) => p.product_images.some((i) => !i.deleted_at)).length,
    [products],
  );

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const hasPhoto = p.product_images.some((i) => !i.deleted_at);
      if (filterMode === 'missing' && hasPhoto) return false;
      if (q && !`${p.sku} ${p.name}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, filterMode, search]);

  const activeProduct = products.find((p) => p.id === selectedProductId) ?? visibleProducts[0];

  const handleSingleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length || !activeProduct) return;
    setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('productId', activeProduct.id);
        fd.append('sku', activeProduct.sku);
        fd.append('alt', activeProduct.name);
        fd.append('setPrimary', String(activeProduct.product_images.length === 0));

        const res = await fetch('/api/admin/upload-image', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) {
          pushToast({ title: 'Upload failed', description: data.error, variant: 'error' });
          continue;
        }
        setProducts((prev) =>
          prev.map((p) =>
            p.id === activeProduct.id
              ? { ...p, product_images: [...p.product_images, data.image] }
              : p,
          ),
        );
      }
      pushToast({ title: 'Optimized WebP image(s) uploaded', variant: 'success' });
    } finally {
      setUploading(false);
    }
  };

  const handleBulkSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const skuMap = new Map(products.map((p) => [p.sku.toUpperCase(), p]));
    const matched = files.map((file) => {
      const m = file.name.toUpperCase().match(/(ELEC-\d{4})/);
      const found = m ? skuMap.get(m[1]) ?? null : null;
      return { file, matchedProduct: found, status: 'pending' as const };
    });
    setBulkMatches(matched);
  };

  const handleBulkCommit = async () => {
    setUploading(true);
    try {
      for (let i = 0; i < bulkMatches.length; i++) {
        const item = bulkMatches[i];
        if (!item.matchedProduct || item.status === 'uploaded') continue;
        const fd = new FormData();
        fd.append('file', item.file);
        fd.append('productId', item.matchedProduct.id);
        fd.append('sku', item.matchedProduct.sku);
        fd.append('alt', item.matchedProduct.name);
        fd.append('setPrimary', 'true');

        const res = await fetch('/api/admin/upload-image', { method: 'POST', body: fd });
        if (res.ok) {
          const data = await res.json();
          setBulkMatches((prev) =>
            prev.map((b, idx) => (idx === i ? { ...b, status: 'uploaded' } : b)),
          );
          setProducts((prev) =>
            prev.map((p) =>
              p.id === item.matchedProduct!.id
                ? { ...p, product_images: [...p.product_images, data.image] }
                : p,
            ),
          );
        } else {
          setBulkMatches((prev) =>
            prev.map((b, idx) => (idx === i ? { ...b, status: 'error' } : b)),
          );
        }
      }
      pushToast({ title: 'Bulk SKU photo upload complete', variant: 'success' });
    } finally {
      setUploading(false);
    }
  };

  const handlePhotoAction = async (
    action: 'set_primary' | 'soft_delete',
    imageId: string,
    productId: string,
  ) => {
    const res = await fetch('/api/admin/upload-image', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, imageId, productId }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          if (action === 'soft_delete') {
            return {
              ...p,
              product_images: p.product_images.map((img) =>
                img.id === imageId ? { ...img, deleted_at: new Date().toISOString() } : img,
              ),
            };
          }
          return {
            ...p,
            product_images: p.product_images.map((img) => ({
              ...img,
              is_primary: img.id === imageId,
            })),
          };
        }),
      );
      pushToast({ title: 'Photo updated', variant: 'success' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Progress Tracker */}
      <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Product Photo Manager</h1>
          <p className="text-xs text-slate-500">
            {withPhotosCount} of {products.length} products have photos • Auto-converts to WebP (150/400/800/1600px) &amp; strips EXIF GPS
          </p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl bg-volt-navy px-4 py-2.5 text-xs font-bold text-white cursor-pointer hover:bg-volt-surface">
          <Upload className="h-4 w-4 text-volt-orange" />
          <span>Bulk Match by Filename (ELEC-0001.jpg)</span>
          <input type="file" multiple accept="image/*" onChange={handleBulkSelect} className="hidden" />
        </label>
      </div>

      {/* Bulk Match Preview */}
      {bulkMatches.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">
              Bulk SKU Match Preview ({bulkMatches.filter((m) => m.matchedProduct).length}/{bulkMatches.length} matched)
            </h2>
            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleBulkCommit()}
              className="rounded-xl bg-volt-orange px-4 py-2 text-xs font-bold text-white"
            >
              {uploading ? 'Uploading...' : 'Upload Matched Photos'}
            </button>
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 text-xs">
            {bulkMatches.map((m, idx) => (
              <div key={idx} className="flex items-center justify-between py-2">
                <span className="font-mono">{m.file.name}</span>
                <span>
                  {m.matchedProduct
                    ? `→ ${m.matchedProduct.sku} (${m.matchedProduct.name})`
                    : 'Unmatched filename'}
                </span>
                <span className="font-bold uppercase">{m.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Product Selector */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-4 space-y-3">
          <div className="flex gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU or name..."
              className="volt-input text-xs py-2"
            />
            <button
              type="button"
              onClick={() => setFilterMode(filterMode === 'all' ? 'missing' : 'all')}
              className={`rounded-xl px-3 py-2 text-xs font-bold shrink-0 border ${
                filterMode === 'missing'
                  ? 'bg-volt-orange text-white border-volt-orange'
                  : 'border-slate-300 dark:border-volt-border'
              }`}
            >
              {filterMode === 'missing' ? 'Missing Only' : 'All'}
            </button>
          </div>

          <div className="max-h-[520px] overflow-y-auto divide-y divide-slate-100 dark:divide-volt-border">
            {visibleProducts.map((p) => {
              const activeImgs = p.product_images.filter((i) => !i.deleted_at);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProductId(p.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition ${
                    activeProduct?.id === p.id ? 'bg-orange-50/70 dark:bg-volt-surface' : 'hover:bg-slate-50 dark:hover:bg-volt-surface/40'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-mono font-bold">{p.sku}</p>
                    <p className="truncate text-slate-600 dark:text-slate-300">{p.name}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-bold">
                    {activeImgs.length > 0 ? (
                      <span className="text-emerald-600 inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {activeImgs.length}
                      </span>
                    ) : (
                      <span className="text-amber-600">0</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Product Gallery + Upload */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-5">
          {activeProduct ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs font-bold text-volt-orange">{activeProduct.sku}</span>
                  <h2 className="font-display text-lg font-bold">{activeProduct.name}</h2>
                </div>
                <div className="flex gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-volt-orange px-4 py-2 text-xs font-bold text-white cursor-pointer hover:bg-volt-orange-hover">
                    <ImageIcon className="h-4 w-4" />
                    <span>{uploading ? 'Optimizing...' : 'Upload Photos'}</span>
                    <input type="file" multiple accept="image/*" onChange={handleSingleUpload} className="hidden" />
                  </label>
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-volt-border px-3 py-2 text-xs font-bold cursor-pointer">
                    <Camera className="h-4 w-4" />
                    <span>Camera</span>
                    <input type="file" accept="image/*" capture="environment" onChange={handleSingleUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {activeProduct.product_images
                  .filter((i) => !i.deleted_at)
                  .map((img) => (
                    <div key={img.id} className="rounded-xl border border-slate-200 dark:border-volt-border p-2.5 space-y-2">
                      <div className="aspect-square overflow-hidden rounded-lg bg-white">
                        <img src={img.url} alt={img.alt ?? activeProduct.name} className="h-full w-full object-contain" />
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() => void handlePhotoAction('set_primary', img.id, activeProduct.id)}
                          className={`inline-flex items-center gap-1 font-bold ${
                            img.is_primary ? 'text-volt-orange' : 'text-slate-400 hover:text-volt-navy'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${img.is_primary ? 'fill-current' : ''}`} />
                          {img.is_primary ? 'Primary' : 'Make Main'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePhotoAction('soft_delete', img.id, activeProduct.id)}
                          className="text-slate-400 hover:text-red-500"
                          title="Delete image"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a product to manage photos.</p>
          )}
        </div>
      </div>
    </div>
  );
}
