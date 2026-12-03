import { AdminProductsTable } from '@/components/admin/AdminProductsTable';
import { createClient } from '@/lib/supabase/server';
import type { Category, ProductWithDetails } from '@/types/store';

export const dynamic = 'force-dynamic';

export default async function AdminProductsPage() {
  const supabase = await createClient();
  const [prodsRes, catsRes] = await Promise.all([
    supabase
      .from('products')
      .select('*, category:categories(id, slug, name), product_images(*)')
      .order('sku', { ascending: true }),
    supabase.from('categories').select('*').order('sort_order', { ascending: true }),
  ]);

  return (
    <AdminProductsTable
      initialProducts={(prodsRes.data ?? []) as unknown as ProductWithDetails[]}
      categories={(catsRes.data ?? []) as Category[]}
    />
  );
}
