import { AdminImagesManager } from '@/components/admin/AdminImagesManager';
import { createClient } from '@/lib/supabase/server';
import type { ProductWithDetails } from '@/types/store';

export const dynamic = 'force-dynamic';

export default async function AdminImagesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('products')
    .select('*, category:categories(id, slug, name), product_images(*)')
    .order('sku', { ascending: true });

  return (
    <AdminImagesManager initialProducts={(data ?? []) as unknown as ProductWithDetails[]} />
  );
}
