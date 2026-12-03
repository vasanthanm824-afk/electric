'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatINR } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/stores/uiStore';
import type { Order, OrderStatus } from '@/types/store';

export default function AdminOrdersPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [orders, setOrders] = useState<Order[]>([]);
  const [editing, setEditing] = useState<Record<string, { status: OrderStatus; courier: string; tracking: string }>>({});

  useEffect(() => {
    void supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        const list = (data ?? []) as Order[];
        setOrders(list);
        const init: Record<string, { status: OrderStatus; courier: string; tracking: string }> = {};
        for (const o of list) {
          init[o.id] = {
            status: o.status,
            courier: o.courier_name ?? '',
            tracking: o.tracking_number ?? '',
          };
        }
        setEditing(init);
      });
  }, []);

  const handleSave = async (orderId: string) => {
    const row = editing[orderId];
    if (!row) return;
    const res = await fetch('/api/admin/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_order',
        order_id: orderId,
        status: row.status,
        courier_name: row.courier,
        tracking_number: row.tracking,
      }),
    });
    if (res.ok) {
      pushToast({ title: 'Order updated', variant: 'success' });
    } else {
      const d = await res.json();
      pushToast({ title: 'Update failed', description: d.error, variant: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Orders ({orders.length})</h1>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-10 text-center text-sm text-slate-500">
          No customer orders yet.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => {
            const ed = editing[o.id];
            return (
              <div key={o.id} className="rounded-2xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-sm">{o.order_number}</span>
                    <span className="ml-2 text-xs text-slate-500">
                      {new Date(o.created_at).toLocaleString('en-IN')} • {o.customer_type.toUpperCase()} • {o.payment_method.toUpperCase()} ({o.payment_status})
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-lg font-extrabold">{formatINR(o.total)}</span>
                    <Link href={`/account/orders/${o.id}/invoice`} target="_blank" className="text-xs font-bold text-volt-orange hover:underline">
                      Invoice
                    </Link>
                  </div>
                </div>

                {ed && (
                  <div className="grid gap-2 sm:grid-cols-4 items-center text-xs">
                    <select
                      value={ed.status}
                      onChange={(e) =>
                        setEditing((prev) => ({
                          ...prev,
                          [o.id]: { ...ed, status: e.target.value as OrderStatus },
                        }))
                      }
                      className="volt-input text-xs py-2"
                    >
                      {['pending', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'refunded'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <input
                      placeholder="Courier name"
                      value={ed.courier}
                      onChange={(e) =>
                        setEditing((prev) => ({ ...prev, [o.id]: { ...ed, courier: e.target.value } }))
                      }
                      className="volt-input text-xs py-2"
                    />
                    <input
                      placeholder="Tracking number"
                      value={ed.tracking}
                      onChange={(e) =>
                        setEditing((prev) => ({ ...prev, [o.id]: { ...ed, tracking: e.target.value } }))
                      }
                      className="volt-input text-xs py-2 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSave(o.id)}
                      className="rounded-xl bg-volt-orange py-2 px-4 font-bold text-white"
                    >
                      Save Status
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
