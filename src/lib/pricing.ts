export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return 'Price on request';
  }
  const hasDecimals = Math.round(amount * 100) % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Discount % = (mrp - price) / mrp, returned only when mrp > price and both are positive.
 */
export function getDiscountPercent(mrp: number | null | undefined, price: number | null | undefined): number | null {
  if (mrp === null || mrp === undefined || price === null || price === undefined) {
    return null;
  }
  if (mrp <= 0 || price < 0 || mrp <= price) {
    return null;
  }
  const pct = Math.round(((mrp - price) / mrp) * 100);
  return pct > 0 ? pct : null;
}

export function getStockStatus(stockQty: number, lowStockThreshold: number): StockStatus {
  if (stockQty <= 0) return 'out_of_stock';
  if (stockQty <= lowStockThreshold) return 'low_stock';
  return 'in_stock';
}

export function getStockLabel(stockQty: number, lowStockThreshold: number): string {
  const status = getStockStatus(stockQty, lowStockThreshold);
  if (status === 'out_of_stock') return 'Out of stock';
  if (status === 'low_stock') return `Low stock (${stockQty} left)`;
  return `In stock (${stockQty} available)`;
}

export function clampQuantity(requested: number, stockQty: number, maxLimit = 100): number {
  if (stockQty <= 0) return 0;
  const upper = Math.min(stockQty, maxLimit);
  return Math.max(1, Math.min(Math.floor(requested), upper));
}

export function isProductPurchasable(product: {
  is_active: boolean;
  status?: string;
  price: number | null;
  stock_qty: number;
  reserved_stock?: number;
}): boolean {
  const published = product.status ? product.status === 'published' : true;
  const available = product.stock_qty - (product.reserved_stock ?? 0);
  return product.is_active && published && product.price !== null && available > 0;
}

export interface GstLineItemInput {
  unitPrice: number;
  quantity: number;
  gstRate?: number | null;
}

export interface GstSummary {
  subtotal: number;
  discount: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstTotal: number;
  shipping: number;
  total: number;
  isIntraState: boolean;
}

export function calculateOrderTotals(params: {
  items: GstLineItemInput[];
  discount?: number;
  businessState: string;
  deliveryState: string;
  freeShippingThreshold: number;
  defaultShippingCharge: number;
  defaultGstRate?: number;
}): GstSummary {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const defaultRate = params.defaultGstRate ?? 18;

  let subtotal = 0;
  let gstTotal = 0;

  for (const item of params.items) {
    const line = round2(item.unitPrice * item.quantity);
    subtotal = round2(subtotal + line);
    const rate = item.gstRate ?? defaultRate;
    gstTotal = round2(gstTotal + round2(line * (rate / 100)));
  }

  const discount = round2(Math.min(subtotal, Math.max(0, params.discount ?? 0)));
  const taxableValue = round2(Math.max(0, subtotal - discount));

  if (subtotal > 0 && discount > 0) {
    gstTotal = round2(gstTotal * (taxableValue / subtotal));
  }

  const isIntraState =
    params.deliveryState.trim().toLowerCase() === params.businessState.trim().toLowerCase();

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (isIntraState) {
    cgstAmount = round2(gstTotal / 2);
    sgstAmount = round2(gstTotal - cgstAmount);
  } else {
    igstAmount = gstTotal;
  }

  const shipping =
    taxableValue > 0 && taxableValue < params.freeShippingThreshold
      ? round2(params.defaultShippingCharge)
      : 0;

  const total = round2(taxableValue + cgstAmount + sgstAmount + igstAmount + shipping);

  return {
    subtotal,
    discount,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    gstTotal,
    shipping,
    total,
    isIntraState,
  };
}
