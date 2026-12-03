'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { PackageSearch, Truck } from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { formatINR } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';
import type { Order, OrderEvent } from '@/types/store';

export default function TrackOrderPage() {
  const { user } = useAuth();
  const [orderNumber, setOrderNumber] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setOrder(null);
    setEvents([]);
    if (!user) {
      setErrorMsg('Please sign in to view your order tracking timeline.');
      return;
    }
    setLoading(true);
    try {
      const { data: ord, error } = await supabase
        .from('orders')
        .select('*')
        .eq('order_number', orderNumber.trim().toUpperCase())
        .maybeSingle();

      if (error || !ord) {
        setErrorMsg('Order not found under your account.');
        return;
      }
      setOrder(ord as Order);
      const { data: evs } = await supabase
        .from('order_events')
        .select('*')
        .eq('order_id', ord.id)
        .order('created_at', { ascending: true });
      setEvents((evs ?? []) as OrderEvent[]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-card">
        <div className="flex items-center gap-2.5 mb-2">
          <PackageSearch className="h-6 w-6 text-volt-orange" />
          <h1 className="font-display text-2xl font-extrabold text-volt-navy">Track Your Order</h1>
        </div>
        <p className="text-xs text-slate-500">
          Enter your VOLT order number (e.g. VLT-1001) to view real-time status and courier tracking.
        </p>

        <form onSubmit={handleTrack} className="mt-5 flex gap-2">
          <input
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="VLT-1001"
            className="volt-input font-mono uppercase"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-volt-orange px-6 py-2.5 text-sm font-bold text-white hover:bg-volt-orange-hover shrink-0"
          >
            {loading ? 'Checking...' : 'Track'}
          </button>
        </form>

        {errorMsg && (
          <p className="mt-4 text-xs font-medium text-red-600">
            {errorMsg}{' '}
            {!user && (
              <Link href="/login?next=/track-order" className="underline font-bold">
                Sign In →
              </Link>
            )}
          </p>
        )}

        {order && (
          <div className="mt-6 border-t border-slate-200 pt-5 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <div>
                <p className="font-mono font-bold text-volt-navy">{order.order_number}</p>
                <p className="text-xs text-slate-500">
                  Total: {formatINR(order.total)} • Status: <strong className="uppercase">{order.status}</strong>
                </p>
              </div>
              {order.tracking_number && (
                <div className="text-right text-xs">
                  <p className="font-semibold text-volt-navy flex items-center gap-1 justify-end">
                    <Truck className="h-4 w-4 text-volt-orange" /> {order.courier_name || 'Courier'}
                  </p>
                  <p className="font-mono text-slate-600">{order.tracking_number}</p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              {events.map((ev) => (
                <div key={ev.id} className="flex items-start justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="font-bold uppercase text-volt-navy">{ev.status}</span>
                    {ev.note && <p className="text-slate-600 mt-0.5">{ev.note}</p>}
                  </div>
                  <span className="text-slate-400">{new Date(ev.created_at).toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
