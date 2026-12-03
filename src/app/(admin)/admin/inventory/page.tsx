'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Boxes } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { InventoryMovement, Product } from '@/types/store';

export default function AdminInventoryPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [productId, setProductId] = useState('');
  const [delta, setDelta] = useState('10');
  const [reason, setReason] = useState('restock');

  const loadData = async () => {
    const [pRes, mRes] = await Promise.all([
      supabase.from('products').select('*').order('stock_qty', { ascending: true }).limit(200),
      supabase.from('inventory_movements').select('*').order('created_at', { ascending: false }).limit(50),
    ]);
    const list = (pRes.data ?? []) as Product[];
    setProducts(list);
    if (!productId && list[0]) setProductId(list[0].id);
    setMovements((mRes.data ?? []) as InventoryMovement[]);
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: productId, delta: Number(delta), reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ title: 'Adjustment blocked', description: data.error, variant: 'error' });
      return;
    }
    pushToast({ title: `Stock updated to ${data.result.new_qty}`, variant: 'success' });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
        <Boxes className="h-6 w-6 text-volt-orange" /> Inventory &amp; Stock Control
      </h1>

      <form onSubmit={handleAdjust} className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 grid gap-3 sm:grid-cols-4 items-end">
        <div className="sm:col-span-2">
          <label className="volt-label">Product</label>
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className="volt-input text-xs">
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name} (Stock: {p.stock_qty})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="volt-label">Delta (+/- Qty)</label>
          <input type="number" required value={delta} onChange={(e) => setDelta(e.target.value)} className="volt-input text-xs" />
        </div>
        <div className="flex gap-2">
          <select value={reason} onChange={(e) => setReason(e.target.value)} className="volt-input text-xs">
            <option value="restock">Restock</option>
            <option value="adjustment">Audit Adjustment</option>
            <option value="damaged">Damaged / Write-off</option>
          </select>
          <button type="submit" className="rounded-xl bg-volt-orange px-4 py-2 text-xs font-bold text-white shrink-0">
            Apply
          </button>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5">
          <h2 className="font-display text-base font-bold mb-3">Low &amp; Out-of-Stock Alerts</h2>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-volt-border text-xs">
            {products
              .filter((p) => p.stock_qty <= p.low_stock_threshold)
              .map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-mono font-bold">{p.sku}</span> — {p.name}
                  </div>
                  <span className={`font-bold ${p.stock_qty === 0 ? 'text-red-500' : 'text-amber-500'}`}>
                    {p.stock_qty} left
                  </span>
                </div>
              ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5">
          <h2 className="font-display text-base font-bold mb-3">Recent Stock Movements</h2>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-volt-border text-xs">
            {movements.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-semibold uppercase">{m.reason}</span>
                  <p className="text-[10px] text-slate-400">{new Date(m.created_at).toLocaleString('en-IN')}</p>
                </div>
                <span className={`font-mono font-bold ${m.delta >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                  {m.delta >= 0 ? `+${m.delta}` : m.delta}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
