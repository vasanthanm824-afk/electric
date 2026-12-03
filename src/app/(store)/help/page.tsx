export default function HelpPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-card space-y-6">
        <h1 className="font-display text-3xl font-extrabold text-volt-navy">Help &amp; Store Policies</h1>

        <section id="shipping" className="space-y-1.5 border-t border-slate-100 pt-4">
          <h2 className="font-display text-lg font-bold text-volt-navy">Shipping Policy</h2>
          <p className="text-sm text-slate-600">
            Orders are dispatched across India after live stock verification. Free delivery applies automatically above the store threshold configured by the administrator.
          </p>
        </section>

        <section id="returns" className="space-y-1.5 border-t border-slate-100 pt-4">
          <h2 className="font-display text-lg font-bold text-volt-navy">Return Policy</h2>
          <p className="text-sm text-slate-600">
            Unopened electrical items in original packaging may be eligible for return or replacement within 7 days of delivery. Contact support with your order number.
          </p>
        </section>

        <section id="privacy" className="space-y-1.5 border-t border-slate-100 pt-4">
          <h2 className="font-display text-lg font-bold text-volt-navy">Privacy Policy</h2>
          <p className="text-sm text-slate-600">
            Customer profiles, addresses, and orders are protected by PostgreSQL Row Level Security. Payment card details are never stored on our servers.
          </p>
        </section>

        <section id="terms" className="space-y-1.5 border-t border-slate-100 pt-4">
          <h2 className="font-display text-lg font-bold text-volt-navy">Terms &amp; Conditions</h2>
          <p className="text-sm text-slate-600">
            All orders are subject to server-side stock availability and GST tax invoicing rules. B2B wholesale rates require an approved wholesale application.
          </p>
        </section>
      </div>
    </div>
  );
}
