export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type TableDef<R, I = Partial<R>, U = Partial<R>, Rel = []> = {
  Row: R;
  Insert: I;
  Update: U;
  Relationships: Rel;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      addresses: TableDef<
        {
          id: string;
          user_id: string;
          full_name: string;
          phone: string;
          line1: string;
          line2: string | null;
          city: string;
          state: string;
          pincode: string;
          is_default: boolean;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          full_name: string;
          phone: string;
          line1: string;
          line2?: string | null;
          city: string;
          state: string;
          pincode: string;
          is_default?: boolean;
          created_at?: string;
        }
      >;
      audit_logs: TableDef<
        {
          id: string;
          actor_id: string | null;
          actor_email: string | null;
          actor_role: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          before_data: Json | null;
          after_data: Json | null;
          created_at: string;
        },
        {
          id?: string;
          actor_id?: string | null;
          actor_email?: string | null;
          actor_role?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          before_data?: Json | null;
          after_data?: Json | null;
          created_at?: string;
        }
      >;
      brands: TableDef<
        {
          id: string;
          name: string;
          slug: string;
          logo_url: string | null;
          website_url: string | null;
          is_featured: boolean;
          is_active: boolean;
          created_at: string;
        },
        {
          id?: string;
          name: string;
          slug: string;
          logo_url?: string | null;
          website_url?: string | null;
          is_featured?: boolean;
          is_active?: boolean;
          created_at?: string;
        }
      >;
      business_settings: TableDef<{
        id: number;
        business_name: string;
        tagline: string;
        domain: string;
        phone: string;
        whatsapp: string;
        email: string;
        address: string;
        state: string;
        gstin: string;
        logo_url: string | null;
        cod_enabled: boolean;
        free_shipping_threshold: number;
        default_shipping_charge: number;
        default_gst_rate: number;
        invoice_prefix: string;
        next_invoice_number: number;
        updated_at: string;
        updated_by: string | null;
      }>;
      cart_items: TableDef<
        {
          id: string;
          cart_id: string;
          product_id: string;
          quantity: number;
        },
        {
          id?: string;
          cart_id: string;
          product_id: string;
          quantity: number;
        }
      >;
      carts: TableDef<
        {
          id: string;
          user_id: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          updated_at?: string;
        }
      >;
      categories: TableDef<
        {
          id: string;
          slug: string;
          name: string;
          image_url: string | null;
          sort_order: number;
          description: string | null;
          is_active: boolean;
          seo_title: string | null;
          seo_description: string | null;
          created_at: string;
        },
        {
          id?: string;
          slug: string;
          name: string;
          image_url?: string | null;
          sort_order?: number;
          description?: string | null;
          is_active?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
        }
      >;
      coupons: TableDef<
        {
          id: string;
          code: string;
          discount_type: 'percent' | 'fixed';
          discount_value: number;
          min_order_value: number;
          max_discount: number | null;
          scope: 'all' | 'retail' | 'wholesale';
          usage_limit: number | null;
          used_count: number;
          starts_at: string | null;
          expires_at: string | null;
          is_active: boolean;
          created_at: string;
        },
        {
          id?: string;
          code: string;
          discount_type: 'percent' | 'fixed';
          discount_value: number;
          min_order_value?: number;
          max_discount?: number | null;
          scope?: 'all' | 'retail' | 'wholesale';
          usage_limit?: number | null;
          used_count?: number;
          starts_at?: string | null;
          expires_at?: string | null;
          is_active?: boolean;
          created_at?: string;
        }
      >;
      homepage_content: TableDef<{
        id: number;
        announcement_text: string;
        announcement_active: boolean;
        hero_banners: Json;
        promo_offers: Json;
        why_shop_with_us: Json;
        section_order: Json;
        updated_at: string;
      }>;
      import_errors: TableDef<{
        id: string;
        job_id: string;
        row_number: number;
        sku: string | null;
        error_message: string;
      }>;
      import_jobs: TableDef<{
        id: string;
        filename: string;
        total_rows: number;
        inserted_count: number;
        updated_count: number;
        skipped_count: number;
        error_count: number;
        status: string;
        created_by: string | null;
        created_at: string;
      }>;
      inventory_movements: TableDef<
        {
          id: string;
          product_id: string;
          delta: number;
          reason: string;
          order_id: string | null;
          created_by: string | null;
          created_at: string;
        },
        {
          id?: string;
          product_id: string;
          delta: number;
          reason: string;
          order_id?: string | null;
          created_by?: string | null;
          created_at?: string;
        }
      >;
      invoices: TableDef<{
        id: string;
        invoice_number: string;
        order_id: string;
        user_id: string;
        taxable_value: number;
        cgst_amount: number;
        sgst_amount: number;
        igst_amount: number;
        total_amount: number;
        snapshot: Json;
        issued_at: string;
      }>;
      newsletter_subscribers: TableDef<
        {
          id: string;
          email: string;
          created_at: string;
        },
        {
          id?: string;
          email: string;
          created_at?: string;
        }
      >;
      order_events: TableDef<{
        id: string;
        order_id: string;
        status: Database['public']['Enums']['order_status'];
        note: string | null;
        created_at: string;
      }>;
      order_items: TableDef<{
        id: string;
        order_id: string;
        product_id: string | null;
        sku: string;
        name: string;
        unit_price: number;
        quantity: number;
        line_total: number;
      }>;
      orders: TableDef<{
        id: string;
        order_number: string;
        user_id: string;
        status: Database['public']['Enums']['order_status'];
        payment_method: Database['public']['Enums']['payment_method'];
        payment_status: Database['public']['Enums']['payment_status'];
        subtotal: number;
        discount: number;
        shipping: number;
        total: number;
        shipping_address: Json;
        razorpay_order_id: string | null;
        razorpay_payment_id: string | null;
        customer_type: 'retail' | 'wholesale';
        gstin: string | null;
        delivery_state: string | null;
        subtotal_taxable: number;
        cgst_amount: number;
        sgst_amount: number;
        igst_amount: number;
        coupon_code: string | null;
        tracking_number: string | null;
        courier_name: string | null;
        internal_notes: string | null;
        invoice_number: string | null;
        created_at: string;
        updated_at: string;
      }>;
      payments: TableDef<{
        id: string;
        order_id: string;
        provider: string;
        provider_order_id: string | null;
        provider_payment_id: string | null;
        amount: number;
        currency: string;
        status: string;
        raw_payload: Json | null;
        created_at: string;
      }>;
      product_images: TableDef<
        {
          id: string;
          product_id: string;
          url: string;
          storage_path: string | null;
          alt: string | null;
          sort_order: number;
          source_url: string | null;
          usage_status: string;
          verification_status: string;
          variants: Json;
          is_primary: boolean;
          deleted_at: string | null;
          created_at: string;
        },
        {
          id?: string;
          product_id: string;
          url: string;
          storage_path?: string | null;
          alt?: string | null;
          sort_order?: number;
          source_url?: string | null;
          usage_status?: string;
          verification_status?: string;
          variants?: Json;
          is_primary?: boolean;
          deleted_at?: string | null;
          created_at?: string;
        }
      >;
      product_models: TableDef<{
        id: string;
        product_id: string;
        glb_url: string | null;
        usdz_url: string | null;
        glb_size_bytes: number | null;
        usdz_size_bytes: number | null;
        placement: 'floor' | 'wall' | 'ceiling';
        scale: string;
        dimensions: string | null;
        ar_enabled: boolean;
        updated_by: string | null;
        updated_at: string;
      }>;
      product_versions: TableDef<{
        id: string;
        product_id: string;
        version_number: number;
        snapshot: Json;
        changed_by: string | null;
        change_summary: string | null;
        created_at: string;
      }>;
      products: TableDef<
        {
          id: string;
          sku: string;
          category_id: string;
          name: string;
          slug: string;
          short_description: string | null;
          description: string | null;
          specifications: Json;
          unit: string | null;
          brand: string | null;
          manufacturer: string | null;
          model_number: string | null;
          hsn_code: string | null;
          gst_rate: number;
          mrp: number | null;
          price: number | null;
          purchase_price: number | null;
          opening_stock: number;
          stock_qty: number;
          reserved_stock: number;
          low_stock_threshold: number;
          is_active: boolean;
          is_demo_data: boolean;
          status: 'draft' | 'published' | 'archived';
          is_featured: boolean;
          is_new_arrival: boolean;
          is_best_seller: boolean;
          popularity: number;
          rating_avg: number;
          rating_count: number;
          dimensions: string | null;
          weight_grams: number | null;
          warranty_info: string | null;
          subcategory: string | null;
          enrichment_status: string;
          brand_verification_status: string;
          image_verification_status: string;
          image_usage_status: string;
          brand_source_url: string | null;
          image_source_url: string | null;
          verification_notes: string | null;
          seo_title: string | null;
          seo_description: string | null;
          related_product_ids: string[];
          version: number;
          model_3d_url: string | null;
          model_usdz_url: string | null;
          ar_enabled: boolean;
          ar_placement: 'floor' | 'wall' | 'ceiling';
          ar_scale: string;
          ar_notes: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          sku: string;
          category_id: string;
          name: string;
          slug: string;
          short_description?: string | null;
          description?: string | null;
          specifications?: Json;
          unit?: string | null;
          brand?: string | null;
          manufacturer?: string | null;
          model_number?: string | null;
          hsn_code?: string | null;
          gst_rate?: number;
          mrp?: number | null;
          price?: number | null;
          purchase_price?: number | null;
          opening_stock?: number;
          stock_qty?: number;
          reserved_stock?: number;
          low_stock_threshold?: number;
          is_active?: boolean;
          is_demo_data?: boolean;
          status?: 'draft' | 'published' | 'archived';
          is_featured?: boolean;
          is_new_arrival?: boolean;
          is_best_seller?: boolean;
          popularity?: number;
          rating_avg?: number;
          rating_count?: number;
          dimensions?: string | null;
          weight_grams?: number | null;
          warranty_info?: string | null;
          subcategory?: string | null;
          seo_title?: string | null;
          seo_description?: string | null;
          related_product_ids?: string[];
          version?: number;
          model_3d_url?: string | null;
          model_usdz_url?: string | null;
          ar_enabled?: boolean;
          ar_placement?: 'floor' | 'wall' | 'ceiling';
          ar_scale?: string;
          ar_notes?: string | null;
        },
        Partial<{
          id: string;
          sku: string;
          category_id: string;
          name: string;
          slug: string;
          short_description: string | null;
          description: string | null;
          specifications: Json;
          unit: string | null;
          brand: string | null;
          manufacturer: string | null;
          model_number: string | null;
          hsn_code: string | null;
          gst_rate: number;
          mrp: number | null;
          price: number | null;
          purchase_price: number | null;
          opening_stock: number;
          stock_qty: number;
          reserved_stock: number;
          low_stock_threshold: number;
          is_active: boolean;
          is_demo_data: boolean;
          status: 'draft' | 'published' | 'archived';
          is_featured: boolean;
          is_new_arrival: boolean;
          is_best_seller: boolean;
          popularity: number;
          rating_avg: number;
          rating_count: number;
          dimensions: string | null;
          weight_grams: number | null;
          warranty_info: string | null;
          subcategory: string | null;
          seo_title: string | null;
          seo_description: string | null;
          related_product_ids: string[];
          version: number;
          model_3d_url: string | null;
          model_usdz_url: string | null;
          ar_enabled: boolean;
          ar_placement: 'floor' | 'wall' | 'ceiling';
          ar_scale: string;
          ar_notes: string | null;
        }>,
        [
          {
            foreignKeyName: 'products_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ]
      >;
      profiles: TableDef<{
        id: string;
        full_name: string | null;
        phone: string | null;
        role: Database['public']['Enums']['user_role'];
        created_at: string;
        updated_at: string;
      }>;
      quotation_items: TableDef<{
        id: string;
        quotation_id: string;
        product_id: string;
        sku: string;
        product_name: string;
        requested_qty: number;
        quoted_unit_price: number | null;
        line_total: number | null;
      }>;
      quotations: TableDef<{
        id: string;
        quote_number: string;
        user_id: string;
        status: 'requested' | 'quoted' | 'accepted' | 'rejected' | 'expired' | 'converted';
        subtotal: number;
        tax_amount: number;
        total: number;
        valid_until: string | null;
        customer_notes: string | null;
        admin_notes: string | null;
        converted_order_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      reviews: TableDef<
        {
          id: string;
          product_id: string;
          user_id: string;
          rating: number;
          title: string | null;
          body: string | null;
          created_at: string;
        },
        {
          id?: string;
          product_id: string;
          user_id: string;
          rating: number;
          title?: string | null;
          body?: string | null;
          created_at?: string;
        }
      >;
      role_permissions: TableDef<{
        role_key: 'super_admin' | 'admin' | 'inventory_manager' | 'order_manager' | 'staff';
        label: string;
        permissions: Json;
        created_at: string;
      }>;
      user_roles: TableDef<{
        user_id: string;
        role_key: 'super_admin' | 'admin' | 'inventory_manager' | 'order_manager' | 'staff';
        is_active: boolean;
        assigned_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      wholesale_applications: TableDef<
        {
          id: string;
          user_id: string;
          business_name: string;
          gstin: string;
          address: string;
          city: string;
          state: string;
          pincode: string;
          contact_name: string;
          phone: string;
          email: string;
          notes: string | null;
          status: 'pending' | 'approved' | 'rejected' | 'suspended';
          tier_id: string | null;
          rejection_reason: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          business_name: string;
          gstin: string;
          address: string;
          city: string;
          state: string;
          pincode: string;
          contact_name: string;
          phone: string;
          email: string;
          notes?: string | null;
          status?: 'pending' | 'approved' | 'rejected' | 'suspended';
          tier_id?: string | null;
        }
      >;
      wholesale_customer_prices: TableDef<{
        id: string;
        user_id: string;
        product_id: string;
        negotiated_price: number;
        min_order_qty: number;
      }>;
      wholesale_prices: TableDef<{
        id: string;
        product_id: string;
        tier_id: string;
        unit_price: number;
        min_order_qty: number;
      }>;
      wholesale_tiers: TableDef<{
        id: string;
        slug: string;
        name: string;
        discount_percent: number;
        default_moq: number;
        description: string | null;
        sort_order: number;
        created_at: string;
      }>;
      wishlist_items: TableDef<
        {
          user_id: string;
          product_id: string;
          created_at: string;
        },
        {
          user_id: string;
          product_id: string;
          created_at?: string;
        }
      >;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      is_approved_wholesale: { Args: Record<string, never>; Returns: boolean };
      adjust_product_stock: {
        Args: {
          p_product_id: string;
          p_delta: number;
          p_reason: string;
          p_actor_id: string;
        };
        Returns: Json;
      };
      create_order_atomic: {
        Args: {
          p_user_id: string;
          p_payment_method: Database['public']['Enums']['payment_method'];
          p_shipping_address: Json;
          p_items: Json;
          p_coupon_code?: string | null;
          p_customer_type?: string;
          p_gstin?: string | null;
        };
        Returns: Json;
      };
      commit_razorpay_payment: {
        Args: {
          p_order_id: string;
          p_razorpay_order_id: string;
          p_razorpay_payment_id: string;
          p_raw_payload?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      order_status:
        | 'pending'
        | 'confirmed'
        | 'packed'
        | 'shipped'
        | 'out_for_delivery'
        | 'delivered'
        | 'cancelled'
        | 'refunded';
      payment_method: 'razorpay' | 'upi' | 'card' | 'cod';
      payment_status: 'pending' | 'paid' | 'failed' | 'refunded' | 'cod_pending';
      user_role: 'customer' | 'admin';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];
export type Enums<T extends keyof Database['public']['Enums']> =
  Database['public']['Enums'][T];
