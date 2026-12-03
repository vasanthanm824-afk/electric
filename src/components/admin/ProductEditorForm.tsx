'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, History, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import type { Category, Product } from '@/types/store';

interface ProductVersionRow {
  id: string;
  version_number: number;
  change_summary: string | null;
  created_at: string;
}

interface ProductEditorFormProps {
  product: Product | null;
  categories: Category[];
  versions: ProductVersionRow[];
}

export function ProductEditorForm({ product, categories, versions }: ProductEditorFormProps) {
  const router = useRouter();
  const pushToast = useUiStore((s) => s.pushToast);

  const [sku, setSku] = useState(product?.sku ?? '');
  const [name, setName] = useState(product?.name ?? '');
  const [slug, setSlug] = useState(product?.slug ?? '');
  const [categoryId, setCategoryId] = useState(product?.category_id ?? categories[0]?.id ?? '');
  const [brand, setBrand] = useState(product?.brand ?? '');
  const [modelNumber, setModelNumber] = useState(product?.model_number ?? '');
  const [unit, setUnit] = useState(product?.unit ?? '1 piece');
  const [hsnCode, setHsnCode] = useState(product?.hsn_code ?? '');
  const [gstRate, setGstRate] = useState(String(product?.gst_rate ?? 18));
  const [purchasePrice, setPurchasePrice] = useState(
    product?.purchase_price != null ? String(product.purchase_price) : '',
  );
  const [mrp, setMrp] = useState(product?.mrp != null ? String(product.mrp) : '');
  const [price, setPrice] = useState(product?.price != null ? String(product.price) : '');
  const [openingStock, setOpeningStock] = useState(String(product?.opening_stock ?? 0));
  const [lowThreshold, setLowThreshold] = useState(String(product?.low_stock_threshold ?? 5));
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>(product?.status ?? 'draft');
  const [isFeatured, setIsFeatured] = useState(product?.is_featured ?? false);
  const [isNewArrival, setIsNewArrival] = useState(product?.is_new_arrival ?? false);
  const [isBestSeller, setIsBestSeller] = useState(product?.is_best_seller ?? false);
  const [shortDesc, setShortDesc] = useState(product?.short_description ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [dimensions, setDimensions] = useState(product?.dimensions ?? '');
  const [warranty, setWarranty] = useState(product?.warranty_info ?? '');
  const [seoTitle, setSeoTitle] = useState(product?.seo_title ?? '');
  const [seoDesc, setSeoDesc] = useState(product?.seo_description ?? '');
  const [model3dUrl, setModel3dUrl] = useState(product?.model_3d_url ?? '');
  const [modelUsdzUrl, setModelUsdzUrl] = useState(product?.model_usdz_url ?? '');
  const [arEnabled, setArEnabled] = useState(product?.ar_enabled ?? false);
  const [arPlacement, setArPlacement] = useState<'floor' | 'wall' | 'ceiling'>(
    product?.ar_placement ?? 'floor',
  );
  const [changeSummary, setChangeSummary] = useState('');

  const initialSpecs =
    product?.specifications && typeof product.specifications === 'object' && !Array.isArray(product.specifications)
      ? Object.entries(product.specifications).map(([k, v]) => ({ key: k, value: String(v ?? '') }))
      : [];
  const [specs, setSpecs] = useState<Array<{ key: string; value: string }>>(initialSpecs);

  const [saving, setSaving] = useState(false);
  const [deleteSkuConfirm, setDeleteSkuConfirm] = useState('');

  const handleNameChange = (nextName: string) => {
    setName(nextName);
    if (!product) {
      setSlug(
        nextName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
      );
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const specsRecord: Record<string, string> = {};
      for (const s of specs) {
        if (s.key.trim()) specsRecord[s.key.trim()] = s.value.trim();
      }

      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: product?.id,
          sku,
          name,
          slug,
          category_id: categoryId,
          brand: brand || null,
          model_number: modelNumber || null,
          unit: unit || null,
          hsn_code: hsnCode || null,
          gst_rate: Number(gstRate) || 18,
          purchase_price: purchasePrice ? Number(purchasePrice) : null,
          mrp: mrp ? Number(mrp) : null,
          price: price ? Number(price) : null,
          opening_stock: Number(openingStock) || 0,
          low_stock_threshold: Number(lowThreshold) || 5,
          status,
          is_featured: isFeatured,
          is_new_arrival: isNewArrival,
          is_best_seller: isBestSeller,
          short_description: shortDesc || null,
          description: description || null,
          dimensions: dimensions || null,
          warranty_info: warranty || null,
          seo_title: seoTitle || null,
          seo_description: seoDesc || null,
          specifications: specsRecord,
          model_3d_url: model3dUrl || null,
          model_usdz_url: modelUsdzUrl || null,
          ar_enabled: arEnabled,
          ar_placement: arPlacement,
          version: product?.version ?? 1,
          change_summary: changeSummary || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ title: 'Save failed', description: data.error, variant: 'error' });
        return;
      }
      pushToast({ title: 'Product saved & storefront revalidated', variant: 'success' });
      if (!product && data.product?.id) {
        router.push(`/admin/products/${data.product.id}`);
      } else {
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    const res = await fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restore_version', version_id: versionId }),
    });
    if (res.ok) {
      pushToast({ title: 'Version restored', variant: 'success' });
      router.refresh();
    }
  };

  const handlePermanentDelete = async () => {
    if (!product) return;
    const res = await fetch(
      `/api/admin/products?id=${encodeURIComponent(product.id)}&confirmSku=${encodeURIComponent(deleteSkuConfirm)}`,
      { method: 'DELETE' },
    );
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: 'Delete blocked', description: data.error, variant: 'error' });
      return;
    }
    pushToast({ title: 'Product deleted permanently', variant: 'info' });
    router.push('/admin/products');
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/products" className="text-xs font-semibold text-volt-orange hover:underline">
            ← Back to Products
          </Link>
          <h1 className="font-display text-2xl font-extrabold mt-1">
            {product ? `Edit ${product.sku}` : 'Create New Electrical Product'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {product && product.status === 'published' && (
            <Link
              href={`/product/${product.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-volt-border px-4 py-2 text-xs font-bold"
            >
              View on Storefront <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-volt-orange px-5 py-2 text-xs font-bold text-white hover:bg-volt-orange-hover"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-4">
            <h2 className="font-display text-base font-bold">Core Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="volt-label">SKU (Unique)</label>
                <input required value={sku} onChange={(e) => setSku(e.target.value)} className="volt-input font-mono" />
              </div>
              <div>
                <label className="volt-label">Category</label>
                <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="volt-input">
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="volt-label">Product Name</label>
                <input required value={name} onChange={(e) => handleNameChange(e.target.value)} className="volt-input" />
              </div>
              <div>
                <label className="volt-label">URL Slug</label>
                <input required value={slug} onChange={(e) => setSlug(e.target.value)} className="volt-input font-mono" />
              </div>
              <div>
                <label className="volt-label">Brand</label>
                <input value={brand} onChange={(e) => setBrand(e.target.value)} className="volt-input" />
              </div>
              <div>
                <label className="volt-label">Model Number</label>
                <input value={modelNumber} onChange={(e) => setModelNumber(e.target.value)} className="volt-input" />
              </div>
              <div>
                <label className="volt-label">Unit</label>
                <input value={unit} onChange={(e) => setUnit(e.target.value)} className="volt-input" />
              </div>
              <div>
                <label className="volt-label">HSN Code</label>
                <input value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} className="volt-input font-mono" />
              </div>
              <div>
                <label className="volt-label">GST Rate (%)</label>
                <input type="number" min={0} max={28} value={gstRate} onChange={(e) => setGstRate(e.target.value)} className="volt-input" />
              </div>
            </div>

            <div>
              <label className="volt-label">Short Description</label>
              <input value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} className="volt-input" />
            </div>
            <div>
              <label className="volt-label">Full Description</label>
              <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className="volt-input" />
            </div>
          </div>

          {/* Pricing & Stock */}
          <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-4">
            <h2 className="font-display text-base font-bold">Pricing &amp; Inventory</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="volt-label">Purchase Price (Admin Only)</label>
                <input type="number" step="0.01" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="volt-input" />
              </div>
              <div>
                <label className="volt-label">MRP (INR)</label>
                <input type="number" step="0.01" value={mrp} onChange={(e) => setMrp(e.target.value)} className="volt-input" />
              </div>
              <div>
                <label className="volt-label">Selling Price (INR)</label>
                <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="volt-input" />
              </div>
              <div>
                <label className="volt-label">Opening Stock</label>
                <input
                  type="number"
                  disabled={Boolean(product)}
                  value={openingStock}
                  onChange={(e) => setOpeningStock(e.target.value)}
                  className="volt-input disabled:opacity-60"
                />
              </div>
              <div>
                <label className="volt-label">Current Stock</label>
                <div className="flex items-center gap-2">
                  <input disabled value={product?.stock_qty ?? openingStock} className="volt-input disabled:opacity-60" />
                  {product && (
                    <Link href="/admin/inventory" className="text-xs font-bold text-volt-orange whitespace-nowrap hover:underline">
                      Adjust
                    </Link>
                  )}
                </div>
              </div>
              <div>
                <label className="volt-label">Low Stock Threshold</label>
                <input type="number" value={lowThreshold} onChange={(e) => setLowThreshold(e.target.value)} className="volt-input" />
              </div>
            </div>
          </div>

          {/* Flexible Specifications */}
          <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Technical Specifications</h2>
              <button
                type="button"
                onClick={() => setSpecs((prev) => [...prev, { key: '', value: '' }])}
                className="inline-flex items-center gap-1 rounded-lg bg-volt-navy px-3 py-1.5 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Add Spec
              </button>
            </div>
            {specs.map((row, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  placeholder="Attribute (e.g. Voltage)"
                  value={row.key}
                  onChange={(e) =>
                    setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, key: e.target.value } : s)))
                  }
                  className="volt-input text-xs"
                />
                <input
                  placeholder="Value (e.g. 240V AC)"
                  value={row.value}
                  onChange={(e) =>
                    setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s)))
                  }
                  className="volt-input text-xs"
                />
                <button
                  type="button"
                  onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {/* 3D & AR Models */}
          <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-4">
            <h2 className="font-display text-base font-bold">3D &amp; AR Configuration</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="volt-label">GLB Model URL</label>
                <input value={model3dUrl} onChange={(e) => setModel3dUrl(e.target.value)} placeholder="https://.../model.glb" className="volt-input text-xs" />
              </div>
              <div>
                <label className="volt-label">USDZ Model URL (iOS Quick Look)</label>
                <input value={modelUsdzUrl} onChange={(e) => setModelUsdzUrl(e.target.value)} placeholder="https://.../model.usdz" className="volt-input text-xs" />
              </div>
              <div>
                <label className="volt-label">Placement Type</label>
                <select value={arPlacement} onChange={(e) => setArPlacement(e.target.value as 'floor' | 'wall' | 'ceiling')} className="volt-input text-xs">
                  <option value="floor">Floor</option>
                  <option value="wall">Wall</option>
                  <option value="ceiling">Ceiling</option>
                </select>
              </div>
              <div className="flex items-center gap-2 pt-5">
                <input id="ar-en" type="checkbox" checked={arEnabled} onChange={(e) => setArEnabled(e.target.checked)} />
                <label htmlFor="ar-en" className="text-xs font-semibold">Enable View in My Room (AR)</label>
              </div>
              <div>
                <label className="volt-label">Dimensions</label>
                <input value={dimensions} onChange={(e) => setDimensions(e.target.value)} placeholder="1200mm Sweep" className="volt-input text-xs" />
              </div>
              <div>
                <label className="volt-label">Warranty Info</label>
                <input value={warranty} onChange={(e) => setWarranty(e.target.value)} placeholder="2 Years Manufacturer Warranty" className="volt-input text-xs" />
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-4">
            <h2 className="font-display text-base font-bold">Visibility &amp; Merchandising</h2>
            <div>
              <label className="volt-label">Publish Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published' | 'archived')}
                className="volt-input"
              >
                <option value="published">Published (Visible on Storefront)</option>
                <option value="draft">Draft (Hidden from Storefront)</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} />
              <span>Best Seller</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
              <span>Featured Product</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={isNewArrival} onChange={(e) => setIsNewArrival(e.target.checked)} />
              <span>New Arrival</span>
            </label>
            <div>
              <label className="volt-label">Edit Summary (Version History)</label>
              <input
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
                placeholder="e.g. Updated MRP & specs"
                className="volt-input text-xs"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-3">
            <h2 className="font-display text-base font-bold">SEO Metadata</h2>
            <input placeholder="SEO Title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className="volt-input text-xs" />
            <textarea rows={2} placeholder="SEO Description" value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} className="volt-input text-xs" />
          </div>

          {product && (
            <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-6 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-1.5">
                <History className="h-4 w-4 text-volt-orange" /> Change History (v{product.version})
              </h2>
              {versions.length === 0 ? (
                <p className="text-xs text-slate-500">No previous edits recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {versions.map((v) => (
                    <div key={v.id} className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-volt-border p-2.5 text-xs">
                      <div>
                        <p className="font-bold">v{v.version_number} — {v.change_summary || 'Update'}</p>
                        <p className="text-[10px] text-slate-400">{new Date(v.created_at).toLocaleString('en-IN')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRestoreVersion(v.id)}
                        className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-volt-surface px-2 py-1 text-[10px] font-bold hover:text-volt-orange"
                      >
                        <RotateCcw className="h-3 w-3" /> Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {product && (
            <div className="rounded-2xl border border-red-200 bg-red-50/60 p-5 space-y-2">
              <h3 className="text-xs font-bold uppercase text-red-700">Permanent Delete (Super Admin / Admin)</h3>
              <p className="text-[11px] text-red-600">
                Type <strong>{product.sku}</strong> to permanently delete (blocked if order history exists).
              </p>
              <div className="flex gap-2">
                <input
                  value={deleteSkuConfirm}
                  onChange={(e) => setDeleteSkuConfirm(e.target.value)}
                  placeholder={product.sku}
                  className="volt-input text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handlePermanentDelete()}
                  className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white shrink-0"
                >
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
