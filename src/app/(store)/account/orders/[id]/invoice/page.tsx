import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { formatINR } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/server';
import { PrintInvoiceButton } from '@/components/store/PrintInvoiceButton';
import type { BusinessSettings, Order, OrderItem } from '@/types/store';

export const dynamic = 'force-dynamic';

export default async function OrderInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const [orderRes, itemsRes, bizRes] = await Promise.all([
    supabase.from('orders').select('*').eq('id', id).maybeSingle(),
    supabase.from('order_items').select('*').eq('order_id', id),
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
  ]);

  const order = orderRes.data as Order | null;
  if (!order) notFound();

  const items = (itemsRes.data ?? []) as OrderItem[];
  const biz = (bizRes.data as BusinessSettings | null) ?? null;
  const addr = order.shipping_address as Record<string, string>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link href="/account" className="text-xs font-bold text-volt-orange hover:underline">
          ← Back to Account
        </Link>
        <PrintInvoiceButton />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-card space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-volt-navy">
              {biz?.business_name || 'VOLT Electricals'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {biz?.address && !biz.address.startsWith('[ADD ') ? biz.address : 'India'}
            </p>
            <p className="text-xs text-slate-600 font-mono mt-0.5">
              GSTIN: {biz?.gstin || 'Not configured'}
            </p>
          </div>
          <div className="text-right text-xs space-y-1">
            <p className="font-display text-lg font-bold text-volt-orange">TAX INVOICE</p>
            <p>Invoice #: <strong className="font-mono">{order.invoice_number || order.order_number}</strong></p>
            <p>Order #: <strong className="font-mono">{order.order_number}</strong></p>
            <p>Date: {new Date(order.created_at).toLocaleDateString('en-IN')}</p>
            <p className="uppercase font-semibold">Payment: {order.payment_method} ({order.payment_status})</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="font-bold uppercase text-slate-400">Bill / Ship To</p>
            <p className="mt-1 font-bold text-volt-navy">{addr?.full_name}</p>
            <p className="text-slate-600">{addr?.line1}{addr?.line2 ? `, ${addr.line2}` : ''}</p>
            <p className="text-slate-600">{addr?.city}, {addr?.state} – {addr?.pincode}</p>
            <p className="text-slate-600">Phone: {addr?.phone}</p>
            {order.gstin && <p className="font-mono mt-1">Customer GSTIN: {order.gstin}</p>}
          </div>
        </div>

        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-y border-slate-200 bg-slate-50 text-volt-navy">
              <th className="py-2.5 px-3">SKU</th>
              <th className="py-2.5 px-3">Description</th>
              <th className="py-2.5 px-3 text-right">Qty</th>
              <th className="py-2.5 px-3 text-right">Unit Price</th>
              <th className="py-2.5 px-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 px-3 font-mono">{item.sku}</td>
                <td className="py-2.5 px-3 font-medium text-volt-navy">{item.name}</td>
                <td className="py-2.5 px-3 text-right">{item.quantity}</td>
                <td className="py-2.5 px-3 text-right">{formatINR(item.unit_price)}</td>
                <td className="py-2.5 px-3 text-right font-semibold">{formatINR(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-full max-w-xs space-y-1.5 text-xs">
            <div className="flex justify-between"><span>Taxable Value</span><span>{formatINR(order.subtotal_taxable || order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatINR(order.discount)}</span></div>}
            {order.cgst_amount > 0 && <div className="flex justify-between"><span>CGST</span><span>{formatINR(order.cgst_amount)}</span></div>}
            {order.sgst_amount > 0 && <div className="flex justify-between"><span>SGST</span><span>{formatINR(order.sgst_amount)}</span></div>}
            {order.igst_amount > 0 && <div className="flex justify-between"><span>IGST</span><span>{formatINR(order.igst_amount)}</span></div>}
            <div className="flex justify-between"><span>Shipping</span><span>{formatINR(order.shipping)}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-volt-navy">
              <span>Grand Total</span>
              <span>{formatINR(order.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
