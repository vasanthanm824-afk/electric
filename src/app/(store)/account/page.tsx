'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { FileText, MapPin, Package, Plus, Trash2, User } from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { formatINR } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';
import { deleteAddress, fetchAddresses, saveAddress, updateProfile } from '@/services/profileService';
import { useUiStore } from '@/stores/uiStore';
import type { Address, Order } from '@/types/store';

export default function AccountPage() {
  const { user, profile, isApprovedWholesale, wholesaleApplication, refreshProfile } = useAuth() as ReturnType<typeof useAuth> & {
    wholesaleApplication?: { status: string } | null;
  };
  const pushToast = useUiStore((s) => s.pushToast);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('Maharashtra');
  const [addrPin, setAddrPin] = useState('');

  useEffect(() => {
    if (!user) return;
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
    void fetchAddresses(user.id).then(setAddresses);
    void supabase
      .from('orders')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setOrders((data ?? []) as Order[]));
  }, [user, profile]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      await updateProfile(user.id, { full_name: fullName.trim(), phone: phone.trim() || null });
      await refreshProfile();
      pushToast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Update failed', description: err instanceof Error ? err.message : '', variant: 'error' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      const saved = await saveAddress(user.id, {
        full_name: fullName || 'Customer',
        phone: phone || '9999999999',
        line1: addrLine1,
        city: addrCity,
        state: addrState,
        pincode: addrPin,
        is_default: addresses.length === 0,
      });
      setAddresses((prev) => [saved, ...prev]);
      setAddrLine1('');
      setAddrCity('');
      setAddrPin('');
      pushToast({ title: 'Address added', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Address error', description: err instanceof Error ? err.message : '', variant: 'error' });
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-slate-600">Please sign in to view your account.</p>
        <Link href="/login?next=/account" className="mt-4 inline-block rounded-xl bg-volt-orange px-6 py-2.5 text-sm font-bold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-volt-navy">
            My Account
          </h1>
          <p className="text-xs text-slate-500">{user.email}</p>
        </div>
        <Link
          href="/wholesale"
          className="rounded-xl border border-volt-navy bg-volt-navy px-4 py-2 text-xs font-bold text-white hover:bg-volt-surface"
        >
          {isApprovedWholesale
            ? 'Open Wholesale B2B Portal'
            : wholesaleApplication?.status === 'pending'
              ? 'Wholesale Application Pending'
              : 'Apply for Wholesale B2B'}
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Profile & Addresses */}
        <div className="lg:col-span-5 space-y-6">
          <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="font-display text-lg font-bold text-volt-navy flex items-center gap-2">
              <User className="h-5 w-5 text-volt-orange" /> Profile Details
            </h2>
            <div>
              <label className="volt-label">Full Name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="volt-input" />
            </div>
            <div>
              <label className="volt-label">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="volt-input" />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-volt-orange px-5 py-2.5 text-xs font-bold text-white hover:bg-volt-orange-hover"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="font-display text-lg font-bold text-volt-navy flex items-center gap-2">
              <MapPin className="h-5 w-5 text-volt-orange" /> Saved Addresses
            </h2>
            <div className="space-y-2.5">
              {addresses.map((addr) => (
                <div key={addr.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs">
                  <div>
                    <p className="font-bold text-volt-navy">{addr.line1}</p>
                    <p className="text-slate-500">{addr.city}, {addr.state} – {addr.pincode}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAddress(user.id, addr.id);
                      setAddresses((prev) => prev.filter((a) => a.id !== addr.id));
                    }}
                    className="text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAddress} className="border-t border-slate-100 pt-4 space-y-2.5">
              <p className="text-xs font-bold text-volt-navy">Add New Address</p>
              <input required placeholder="Address line 1" value={addrLine1} onChange={(e) => setAddrLine1(e.target.value)} className="volt-input text-xs" />
              <div className="grid grid-cols-3 gap-2">
                <input required placeholder="City" value={addrCity} onChange={(e) => setAddrCity(e.target.value)} className="volt-input text-xs" />
                <input required placeholder="State" value={addrState} onChange={(e) => setAddrState(e.target.value)} className="volt-input text-xs" />
                <input required pattern="[0-9]{6}" placeholder="Pincode" value={addrPin} onChange={(e) => setAddrPin(e.target.value)} className="volt-input text-xs" />
              </div>
              <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-volt-navy px-4 py-2 text-xs font-bold text-white">
                <Plus className="h-3.5 w-3.5" /> Add Address
              </button>
            </form>
          </div>
        </div>

        {/* Orders History */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="font-display text-lg font-bold text-volt-navy flex items-center gap-2">
              <Package className="h-5 w-5 text-volt-orange" /> Order History ({orders.length})
            </h2>

            {orders.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">You haven&apos;t placed any orders yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div key={order.id} className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-volt-navy">{order.order_number}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-volt-navy">
                          {order.status}
                        </span>
                        <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-volt-orange">
                          {order.payment_status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {new Date(order.created_at).toLocaleString('en-IN')} • {order.payment_method.toUpperCase()}
                        {order.tracking_number ? ` • Tracking: ${order.courier_name ?? ''} ${order.tracking_number}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-display text-base font-extrabold text-volt-navy">
                        {formatINR(order.total)}
                      </span>
                      <Link
                        href={`/account/orders/${order.id}/invoice`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-volt-navy hover:border-volt-orange"
                      >
                        <FileText className="h-3.5 w-3.5" /> Invoice
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
