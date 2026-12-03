'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Tag, Truck } from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { useCart } from '@/hooks/useCart';
import { formatINR, type GstSummary } from '@/lib/pricing';
import { fetchAddresses, saveAddress } from '@/services/profileService';
import { useUiStore } from '@/stores/uiStore';
import type { Address } from '@/types/store';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, profile, isApprovedWholesale } = useAuth();
  const { items, refresh: refreshCart } = useCart();
  const pushToast = useUiStore((s) => s.pushToast);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [pincode, setPincode] = useState('');
  const [gstin, setGstin] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'razorpay'>('cod');
  const [codEnabled, setCodEnabled] = useState(true);
  const [summary, setSummary] = useState<GstSummary | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [placing, setPlacing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: string;
    orderNumber: string;
    invoiceNumber: string;
    total: number;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
    fetchAddresses(user.id)
      .then((list) => {
        setAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.is_default) ?? list[0];
          setSelectedAddressId(def.id);
        }
      })
      .catch(() => {});
  }, [user, profile]);

  const activeAddress =
    selectedAddressId !== 'new'
      ? addresses.find((a) => a.id === selectedAddressId)
      : null;

  const deliveryState = activeAddress?.state ?? stateName;

  const refreshQuote = useCallback(async () => {
    if (items.length === 0) return;
    try {
      const res = await fetch('/api/checkout/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
          delivery_state: deliveryState || 'Maharashtra',
          coupon_code: appliedCoupon || null,
          customer_type: isApprovedWholesale ? 'wholesale' : 'retail',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSummary(data.summary);
        setCodEnabled(Boolean(data.cod_enabled));
        setCouponError(data.couponError ?? null);
        setWarnings(data.warnings ?? []);
        if (!data.cod_enabled && paymentMethod === 'cod') {
          setPaymentMethod('razorpay');
        }
      }
    } catch {
      // ignore transient preview error
    }
  }, [items, deliveryState, appliedCoupon, isApprovedWholesale, paymentMethod]);

  useEffect(() => {
    void refreshQuote();
  }, [refreshQuote]);

  const loadRazorpayScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push('/login?next=/checkout');
      return;
    }
    if (items.length === 0) return;

    const shippingAddress = activeAddress
      ? {
          full_name: activeAddress.full_name,
          phone: activeAddress.phone,
          line1: activeAddress.line1,
          line2: activeAddress.line2,
          city: activeAddress.city,
          state: activeAddress.state,
          pincode: activeAddress.pincode,
        }
      : {
          full_name: fullName.trim(),
          phone: phone.trim(),
          line1: line1.trim(),
          line2: line2.trim() || null,
          city: city.trim(),
          state: stateName.trim(),
          pincode: pincode.trim(),
        };

    setPlacing(true);
    try {
      if (!activeAddress && user) {
        await saveAddress(user.id, {
          ...shippingAddress,
          is_default: addresses.length === 0,
        }).catch(() => {});
      }

      const res = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_method: paymentMethod,
          shipping_address: shippingAddress,
          coupon_code: appliedCoupon || null,
          customer_type: isApprovedWholesale ? 'wholesale' : 'retail',
          gstin: gstin.trim() || null,
          items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ title: 'Checkout blocked', description: data.error, variant: 'error' });
        return;
      }

      if (data.mode === 'cod') {
        await refreshCart();
        setConfirmedOrder({
          orderId: data.orderId,
          orderNumber: data.orderNumber,
          invoiceNumber: data.invoiceNumber,
          total: data.total,
        });
        pushToast({ title: `Order ${data.orderNumber} confirmed!`, variant: 'success' });
        return;
      }

      // Razorpay Flow
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        pushToast({ title: 'Could not load Razorpay checkout', variant: 'error' });
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amountPaise,
        currency: data.currency,
        name: 'VOLT Electricals',
        description: `Order ${data.orderNumber}`,
        order_id: data.razorpayOrderId,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch('/api/checkout/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              order_id: data.orderId,
              ...response,
            }),
          });
          const verifyData = await verifyRes.json();
          if (verifyRes.ok && verifyData.verified) {
            await refreshCart();
            setConfirmedOrder({
              orderId: data.orderId,
              orderNumber: data.orderNumber,
              invoiceNumber: '',
              total: Number(data.amountPaise) / 100,
            });
            pushToast({ title: `Payment verified for ${data.orderNumber}`, variant: 'success' });
          } else {
            pushToast({
              title: 'Signature verification failed',
              description: verifyData.error,
              variant: 'error',
            });
          }
        },
        prefill: {
          name: shippingAddress.full_name,
          email: user.email,
          contact: shippingAddress.phone,
        },
        theme: { color: '#F97316' },
      });
      rzp.open();
    } catch (err) {
      pushToast({
        title: 'Checkout error',
        description: err instanceof Error ? err.message : 'Unable to place order',
        variant: 'error',
      });
    } finally {
      setPlacing(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-card space-y-4">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
          <h1 className="font-display text-2xl font-extrabold text-volt-navy">
            Order Confirmed: {confirmedOrder.orderNumber}
          </h1>
          <p className="text-sm text-slate-600">
            Total Paid / Payable: <strong className="text-volt-navy">{formatINR(confirmedOrder.total)}</strong>
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href={`/account/orders/${confirmedOrder.orderId}/invoice`}
              className="rounded-xl bg-volt-orange px-5 py-2.5 text-sm font-bold text-white hover:bg-volt-orange-hover"
            >
              View GST Tax Invoice
            </Link>
            <Link
              href="/account"
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-volt-navy hover:bg-slate-50"
            >
              View My Orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-card space-y-4">
          <Lock className="mx-auto h-10 w-10 text-volt-orange" />
          <h1 className="font-display text-2xl font-bold text-volt-navy">Sign in to Checkout</h1>
          <p className="text-sm text-slate-500">
            Your guest cart items will automatically sync to your account upon sign-in.
          </p>
          <Link
            href="/login?next=/checkout"
            className="inline-block rounded-xl bg-volt-orange px-6 py-3 text-sm font-bold text-white"
          >
            Sign In / Create Account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-volt-navy mb-6">
        Secure Checkout
      </h1>

      {warnings.length > 0 && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 space-y-1">
          {warnings.map((w) => <p key={w}>{w}</p>)}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          {/* Delivery Address */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="font-display text-lg font-bold text-volt-navy flex items-center gap-2">
              <Truck className="h-5 w-5 text-volt-orange" /> 1. Delivery Address
            </h2>

            {addresses.length > 0 && (
              <div className="space-y-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition ${
                      selectedAddressId === addr.id
                        ? 'border-volt-orange bg-orange-50/40'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="addr"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="mt-1 text-volt-orange"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-volt-navy">
                        {addr.full_name} • {addr.phone}
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} – {addr.pincode}
                      </p>
                    </div>
                  </label>
                ))}
                <label className="flex items-center gap-2 text-xs font-semibold text-volt-navy cursor-pointer pt-1">
                  <input
                    type="radio"
                    name="addr"
                    checked={selectedAddressId === 'new'}
                    onChange={() => setSelectedAddressId('new')}
                  />
                  <span>Use a new delivery address</span>
                </label>
              </div>
            )}

            {selectedAddressId === 'new' && (
              <div className="grid gap-3 sm:grid-cols-2 pt-2">
                <div>
                  <label className="volt-label">Full Name</label>
                  <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="volt-input" />
                </div>
                <div>
                  <label className="volt-label">Phone</label>
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" className="volt-input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="volt-label">Address Line 1</label>
                  <input required value={line1} onChange={(e) => setLine1(e.target.value)} className="volt-input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="volt-label">Address Line 2 (Optional)</label>
                  <input value={line2} onChange={(e) => setLine2(e.target.value)} className="volt-input" />
                </div>
                <div>
                  <label className="volt-label">City</label>
                  <input required value={city} onChange={(e) => setCity(e.target.value)} className="volt-input" />
                </div>
                <div>
                  <label className="volt-label">State</label>
                  <input required value={stateName} onChange={(e) => setStateName(e.target.value)} className="volt-input" />
                </div>
                <div>
                  <label className="volt-label">6-Digit Pincode</label>
                  <input required pattern="[0-9]{6}" value={pincode} onChange={(e) => setPincode(e.target.value)} className="volt-input" />
                </div>
                <div>
                  <label className="volt-label">Customer GSTIN (Optional)</label>
                  <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="For B2B GST credit" className="volt-input" />
                </div>
              </div>
            )}
          </div>

          {/* Payment Method */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="font-display text-lg font-bold text-volt-navy flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-volt-orange" /> 2. Payment Method
            </h2>

            <div className="space-y-2.5">
              {codEnabled && (
                <label
                  className={`flex items-center justify-between rounded-xl border p-4 cursor-pointer ${
                    paymentMethod === 'cod' ? 'border-volt-orange bg-orange-50/40' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="pay"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                    />
                    <div>
                      <p className="text-sm font-bold text-volt-navy">Cash on Delivery (COD)</p>
                      <p className="text-xs text-slate-500">Pay via cash or UPI upon delivery</p>
                    </div>
                  </div>
                </label>
              )}

              <label
                className={`flex items-center justify-between rounded-xl border p-4 cursor-pointer ${
                  paymentMethod === 'razorpay' ? 'border-volt-orange bg-orange-50/40' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="pay"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                  />
                  <div>
                    <p className="text-sm font-bold text-volt-navy">
                      Razorpay Online (UPI, Cards, Netbanking, Wallets)
                    </p>
                    <p className="text-xs text-slate-500">
                      Verified server-side with HMAC signature &amp; webhook protection
                    </p>
                  </div>
                </div>
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              </label>
            </div>
          </div>
        </div>

        {/* Summary & Coupon */}
        <aside className="lg:col-span-5">
          <div className="sticky top-28 rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="font-display text-lg font-bold text-volt-navy">
              Server-Verified Summary ({items.length} SKUs)
            </h2>

            {/* Coupon */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon code"
                  className="volt-input pl-9 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setAppliedCoupon(couponInput.trim())}
                className="rounded-xl bg-volt-navy px-4 py-2 text-xs font-bold text-white hover:bg-volt-surface"
              >
                Apply
              </button>
            </div>
            {couponError && <p className="text-xs text-red-600">{couponError}</p>}

            {summary && (
              <div className="space-y-2 border-t border-slate-100 pt-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatINR(summary.subtotal)}</span>
                </div>
                {summary.discount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span>Discount ({appliedCoupon})</span>
                    <span>-{formatINR(summary.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Taxable Value</span>
                  <span>{formatINR(summary.taxableValue)}</span>
                </div>
                {summary.isIntraState ? (
                  <>
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>CGST</span>
                      <span>{formatINR(summary.cgstAmount)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>SGST</span>
                      <span>{formatINR(summary.sgstAmount)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>IGST (Inter-state)</span>
                    <span>{formatINR(summary.igstAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span>{summary.shipping === 0 ? 'FREE' : formatINR(summary.shipping)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 font-display text-xl font-extrabold text-volt-navy">
                  <span>Total Payable</span>
                  <span>{formatINR(summary.total)}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={placing || items.length === 0}
              className="w-full rounded-xl bg-volt-orange py-3.5 text-sm font-bold text-white hover:bg-volt-orange-hover transition shadow-orange-glow disabled:opacity-50"
            >
              {placing
                ? 'Processing Order...'
                : paymentMethod === 'cod'
                  ? 'Confirm COD Order'
                  : 'Pay Securely with Razorpay'}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
