import { z } from 'zod';

export const productEditorSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().min(2, 'SKU is required').max(64),
  name: z.string().trim().min(2, 'Product name is required').max(200),
  slug: z.string().trim().min(2, 'Slug is required').max(220),
  category_id: z.string().uuid('Select a valid category'),
  brand: z.string().trim().max(120).optional().nullable(),
  manufacturer: z.string().trim().max(160).optional().nullable(),
  model_number: z.string().trim().max(120).optional().nullable(),
  short_description: z.string().trim().max(500).optional().nullable(),
  description: z.string().trim().max(8000).optional().nullable(),
  unit: z.string().trim().max(60).optional().nullable(),
  hsn_code: z.string().trim().max(20).optional().nullable(),
  gst_rate: z.coerce.number().min(0).max(28).default(18),
  purchase_price: z.coerce.number().min(0).nullable().optional(),
  mrp: z.coerce.number().min(0).nullable().optional(),
  price: z.coerce.number().min(0).nullable().optional(),
  low_stock_threshold: z.coerce.number().int().min(0).default(5),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  is_featured: z.boolean().default(false),
  is_new_arrival: z.boolean().default(false),
  is_best_seller: z.boolean().default(false),
  dimensions: z.string().trim().max(120).optional().nullable(),
  weight_grams: z.coerce.number().int().min(0).nullable().optional(),
  warranty_info: z.string().trim().max(300).optional().nullable(),
  seo_title: z.string().trim().max(160).optional().nullable(),
  seo_description: z.string().trim().max(320).optional().nullable(),
  specifications: z.record(z.string(), z.string()).default({}),
  related_product_ids: z.array(z.string().uuid()).default([]),
  version: z.coerce.number().int().min(1).default(1),
  change_summary: z.string().trim().max(240).optional(),
}).refine(
  (data) => data.mrp == null || data.price == null || data.price <= data.mrp,
  { message: 'Selling price cannot exceed MRP', path: ['price'] },
);

export const addressSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, 'Valid phone number required'),
  line1: z.string().trim().min(4, 'Address line 1 is required').max(200),
  line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  pincode: z.string().trim().regex(/^[0-9]{6}$/, 'Valid 6-digit Indian pincode required'),
});

export const checkoutSchema = z.object({
  payment_method: z.enum(['razorpay', 'cod']),
  shipping_address: addressSchema,
  coupon_code: z.string().trim().max(40).optional().nullable(),
  customer_type: z.enum(['retail', 'wholesale']).default('retail'),
  gstin: z.string().trim().max(20).optional().nullable(),
  items: z.array(
    z.object({
      product_id: z.string().uuid(),
      quantity: z.number().int().min(1).max(10000),
    }),
  ).min(1, 'Cart cannot be empty'),
});

export const wholesaleApplicationSchema = z.object({
  business_name: z.string().trim().min(2, 'Business name is required').max(180),
  gstin: z.string().trim().regex(/^[0-9A-Z]{15}$/i, 'Enter a valid 15-character GSTIN'),
  address: z.string().trim().min(5, 'Business address is required').max(300),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().trim().regex(/^[0-9]{6}$/, 'Valid 6-digit pincode required'),
  contact_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, 'Valid phone required'),
  email: z.string().trim().email('Valid business email required'),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const businessSettingsSchema = z.object({
  business_name: z.string().trim().min(2).max(160),
  tagline: z.string().trim().max(240),
  domain: z.string().trim().max(160),
  phone: z.string().trim().max(40),
  whatsapp: z.string().trim().max(40),
  email: z.string().trim().max(160),
  address: z.string().trim().max(400),
  state: z.string().trim().min(2).max(100),
  gstin: z.string().trim().max(30),
  logo_url: z.string().trim().nullable().optional(),
  cod_enabled: z.boolean(),
  free_shipping_threshold: z.coerce.number().min(0),
  default_shipping_charge: z.coerce.number().min(0),
  default_gst_rate: z.coerce.number().min(0).max(28),
  invoice_prefix: z.string().trim().min(2).max(20),
});

export type ProductEditorValues = z.infer<typeof productEditorSchema>;
export type CheckoutPayload = z.infer<typeof checkoutSchema>;
export type WholesaleApplicationValues = z.infer<typeof wholesaleApplicationSchema>;
export type BusinessSettingsValues = z.infer<typeof businessSettingsSchema>;
