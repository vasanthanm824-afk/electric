'use client';

import { Printer } from 'lucide-react';

export function PrintInvoiceButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-xl bg-volt-navy px-4 py-2 text-xs font-bold text-white hover:bg-volt-surface"
    >
      <Printer className="h-4 w-4" /> Print / Save PDF
    </button>
  );
}
