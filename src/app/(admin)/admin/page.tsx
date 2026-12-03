import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  ClipboardList,
  ImageIcon,
  IndianRupee,
  Package,
} from 'lucide-react';
import { formatINR } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const [productsRes, imagesRes, ordersRes, wholesaleRes] = await Promise.all([
    supabase.from('products').select('id, stock_qty, low_stock_threshold, status'),
    supabase.from('product_images').select('product_id').is('deleted_at', null),
    supabase.from('orders').select('id, order_number, total, status, payment_status, customer_type, created_at').order('created_at', { ascending: false }).limit(50),
    supabase.from('wholesale_applications').select('id, status'),
  ]);

  const products = productsRes.data ?? [];
  const imageSet = new Set((imagesRes.data ?? []).map((i) => i.product_id));
  const orders = ordersRes.data ?? [];
  const wholesaleApps = wholesaleRes.data ?? [];

  const totalProducts = products.length;
  const productsWithPhotos = products.filter((p) => imageSet.has(p.id)).length;
  const missingPhotos = totalProducts - productsWithPhotos;
  const lowStockCount = products.filter((p) => p.stock_qty > 0 && p.stock_qty <= p.low_stock_threshold).length;
  const outOfStockCount = products.filter((p) => p.stock_qty <= 0).length;

  const totalSales = orders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
    .reduce((sum, o) => sum + Number(o.total), 0);

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todaySales = orders
    .filter((o) => o.created_at.startsWith(todayPrefix) && o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total), 0);

  const pendingOrders = orders.filter((o) => o.status === 'pending').length;
  const wholesaleOrders = orders.filter((o) => o.customer_type === 'wholesale').length;
  const pendingWholesale = wholesaleApps.filter((w) => w.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Operations Dashboard</h1>
          <p className="text-xs text-slate-500">Live metrics from Supabase PostgreSQL &amp; Storage</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/products/new" className="rounded-xl bg-volt-orange px-4 py-2 text-xs font-bold text-white hover:bg-volt-orange-hover">
            + Add Product
          </Link>
          <Link href="/admin/images" className="rounded-xl bg-volt-navy px-4 py-2 text-xs font-bold text-white hover:bg-volt-surface">
            Upload Photos
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Sales</span>
            <IndianRupee className="h-4 w-4 text-volt-orange" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold">{formatINR(totalSales)}</p>
          <p className="mt-1 text-[11px] text-slate-500">Today: {formatINR(todaySales)}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Orders</span>
            <ClipboardList className="h-4 w-4 text-volt-indigo" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold">{orders.length}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Pending: {pendingOrders} • Wholesale: {wholesaleOrders}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Catalog &amp; Stock</span>
            <Package className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold">{totalProducts} SKUs</p>
          <p className="mt-1 text-[11px] text-amber-600">
            Low stock: {lowStockCount} • Out: {outOfStockCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Photo Coverage</span>
            <ImageIcon className="h-4 w-4 text-volt-orange" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold">
            {productsWithPhotos} / {totalProducts}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Missing photos: {missingPhotos}
          </p>
        </div>
      </div>

      {/* Action Alerts & Recent Orders */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Recent Orders</h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-volt-orange hover:underline">
              Manage All →
            </Link>
          </div>
          {orders.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No real customer orders placed yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-volt-border text-xs">
              {orders.slice(0, 8).map((o) => (
                <div key={o.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-mono font-bold">{o.order_number}</span>
                    <span className="ml-2 uppercase rounded bg-slate-100 dark:bg-volt-surface px-1.5 py-0.5 text-[10px]">
                      {o.status}
                    </span>
                  </div>
                  <span className="font-bold">{formatINR(o.total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Building2 className="h-4 w-4 text-volt-orange" /> Wholesale Queue
            </h2>
            <p className="text-xs text-slate-500">
              Pending wholesale applications awaiting review: <strong>{pendingWholesale}</strong>
            </p>
            <Link
              href="/admin/wholesale"
              className="inline-block rounded-xl bg-volt-navy px-4 py-2 text-xs font-bold text-white hover:bg-volt-surface"
            >
              Review Wholesale Accounts
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Inventory Health
            </h2>
            <p className="text-xs text-slate-500">
              {outOfStockCount} out-of-stock SKUs and {lowStockCount} low-stock SKUs need attention.
            </p>
            <Link
              href="/admin/inventory"
              className="inline-block rounded-xl border border-slate-300 dark:border-volt-border px-4 py-2 text-xs font-bold hover:border-volt-orange"
            >
              Open Stock Adjustments
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
