import { WholesaleClient, type WholesaleCatalogRow } from '@/components/store/WholesaleClient';
import { getServerSessionContext } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import type { ProductWithDetails, Quotation, QuotationItem } from '@/types/store';

export const dynamic = 'force-dynamic';

export default async function WholesalePage() {
  const sessionCtx = await getServerSessionContext();
  const supabase = await createClient();

  let catalogRows: WholesaleCatalogRow[] = [];
  let quotations: Array<Quotation & { quotation_items: QuotationItem[] }> = [];

  if (sessionCtx.isApprovedWholesale && sessionCtx.user) {
    const [prodsRes, tierPricesRes, custPricesRes, quotesRes] = await Promise.all([
      supabase
        .from('products')
        .select('*, category:categories(id, slug, name), product_images(*)')
        .eq('is_active', true)
        .eq('status', 'published')
        .order('sku', { ascending: true })
        .limit(250),
      sessionCtx.wholesaleApplication?.tier_id
        ? supabase
            .from('wholesale_prices')
            .select('*')
            .eq('tier_id', sessionCtx.wholesaleApplication.tier_id)
        : Promise.resolve({ data: [] }),
      supabase
        .from('wholesale_customer_prices')
        .select('*')
        .eq('user_id', sessionCtx.user.id),
      supabase
        .from('quotations')
        .select('*, quotation_items(*)')
        .eq('user_id', sessionCtx.user.id)
        .order('created_at', { ascending: false }),
    ]);

    const tierMap = new Map(
      (tierPricesRes.data ?? []).map((t) => [t.product_id, t]),
    );
    const custMap = new Map(
      (custPricesRes.data ?? []).map((c) => [c.product_id, c]),
    );
    const discPct = Number(sessionCtx.wholesaleTier?.discount_percent ?? 10);
    const defMoq = sessionCtx.wholesaleTier?.default_moq ?? 10;

    catalogRows = ((prodsRes.data ?? []) as unknown as ProductWithDetails[])
      .filter((p) => p.price !== null)
      .map((p) => {
        const cust = custMap.get(p.id);
        const tierP = tierMap.get(p.id);
        const wholesaleUnitPrice = cust
          ? Number(cust.negotiated_price)
          : tierP
            ? Number(tierP.unit_price)
            : Math.round(Number(p.price) * (1 - discPct / 100) * 100) / 100;
        const minOrderQty = cust?.min_order_qty ?? tierP?.min_order_qty ?? defMoq;
        return { product: p, wholesaleUnitPrice, minOrderQty };
      });

    quotations = (quotesRes.data ?? []) as unknown as Array<
      Quotation & { quotation_items: QuotationItem[] }
    >;
  }

  return (
    <WholesaleClient
      application={sessionCtx.wholesaleApplication}
      tier={sessionCtx.wholesaleTier}
      catalogRows={catalogRows}
      quotations={quotations}
    />
  );
}
