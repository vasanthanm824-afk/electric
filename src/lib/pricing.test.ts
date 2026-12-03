import { describe, expect, it } from 'vitest';
import {
  calculateOrderTotals,
  clampQuantity,
  formatINR,
  getDiscountPercent,
  getStockLabel,
  getStockStatus,
  isProductPurchasable,
} from './pricing';

describe('pricing & stock utilities', () => {
  it('formats INR amounts and handles null as Price on request', () => {
    expect(formatINR(null)).toBe('Price on request');
    expect(formatINR(undefined)).toBe('Price on request');
    expect(formatINR(2299)).toBe('₹2,299');
    expect(formatINR(1234.5)).toBe('₹1,234.50');
  });

  it('computes discount percentage only when mrp > price', () => {
    expect(getDiscountPercent(1000, 800)).toBe(20);
    expect(getDiscountPercent(2299, 2299)).toBeNull();
    expect(formatINR(983)).toBe('₹983');
    expect(getDiscountPercent(983, 894)).toBe(9);
    expect(getDiscountPercent(500, 600)).toBeNull();
    expect(getDiscountPercent(null, 500)).toBeNull();
    expect(getDiscountPercent(500, null)).toBeNull();
  });

  it('classifies stock status using low_stock_threshold', () => {
    expect(getStockStatus(0, 5)).toBe('out_of_stock');
    expect(getStockStatus(3, 5)).toBe('low_stock');
    expect(getStockStatus(5, 5)).toBe('low_stock');
    expect(getStockStatus(12, 5)).toBe('in_stock');
    expect(getStockLabel(3, 5)).toBe('Low stock (3 left)');
    expect(getStockLabel(0, 5)).toBe('Out of stock');
  });

  it('clamps quantity to available stock and 100 max limit', () => {
    expect(clampQuantity(5, 0)).toBe(0);
    expect(clampQuantity(0, 10)).toBe(1);
    expect(clampQuantity(15, 10)).toBe(10);
    expect(clampQuantity(150, 200)).toBe(100);
  });

  it('checks purchasability based on active, published, non-null price, and available stock', () => {
    expect(isProductPurchasable({ is_active: true, status: 'published', price: 500, stock_qty: 10 })).toBe(true);
    expect(isProductPurchasable({ is_active: true, status: 'draft', price: 500, stock_qty: 10 })).toBe(false);
    expect(isProductPurchasable({ is_active: true, price: null, stock_qty: 10 })).toBe(false);
    expect(isProductPurchasable({ is_active: true, price: 500, stock_qty: 0 })).toBe(false);
    expect(isProductPurchasable({ is_active: true, price: 500, stock_qty: 5, reserved_stock: 5 })).toBe(false);
    expect(isProductPurchasable({ is_active: false, price: 500, stock_qty: 10 })).toBe(false);
  });

  it('calculates intra-state CGST/SGST and inter-state IGST with free shipping threshold', () => {
    const intra = calculateOrderTotals({
      items: [{ unitPrice: 1000, quantity: 1, gstRate: 18 }],
      businessState: 'Maharashtra',
      deliveryState: 'Maharashtra',
      freeShippingThreshold: 1999,
      defaultShippingCharge: 99,
    });
    expect(intra.isIntraState).toBe(true);
    expect(intra.cgstAmount).toBe(90);
    expect(intra.sgstAmount).toBe(90);
    expect(intra.igstAmount).toBe(0);
    expect(intra.shipping).toBe(99);
    expect(intra.total).toBe(1279);

    const inter = calculateOrderTotals({
      items: [{ unitPrice: 2500, quantity: 1, gstRate: 18 }],
      businessState: 'Maharashtra',
      deliveryState: 'Karnataka',
      freeShippingThreshold: 1999,
      defaultShippingCharge: 99,
    });
    expect(inter.isIntraState).toBe(false);
    expect(inter.cgstAmount).toBe(0);
    expect(inter.sgstAmount).toBe(0);
    expect(inter.igstAmount).toBe(450);
    expect(inter.shipping).toBe(0);
    expect(inter.total).toBe(2950);
  });
});
