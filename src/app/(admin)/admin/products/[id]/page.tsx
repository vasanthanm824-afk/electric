import { notFound } from 'next/navigation';
import { ProductEditorForm } from '@/components/admin/ProductEditorForm';
import { createClient } from '@/lib/supabase/server';
import type { Category, Product } from '@/types/store';

export const dynamic = 'force-dynamic';

export default async function AdminProductEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [catsRes, prodRes, verRes] = await Promise.all([
    supabase.from('categories').select('*').order('sort_order'),
    id === 'new'
      ? Promise.resolve({ data: null })
      : supabase.from('products').select('*').eq('id', id).maybeSingle(),
    id === 'new'
      ? Promise.resolve({ data: [] })
      : supabase
          .from('product_versions')
          .select('id, version_number, change_summary, created_at')
          .eq('product_id', id)
          .order('version_number', { ascending: false }),
  ]);

  if (id !== 'new' && !prodRes.data) notFound();

  return (
    <ProductEditorForm
      product={(prodRes.data as Product | null) ?? null}
      categories={(catsRes.data ?? []) as Category[]}
      versions={(verRes.data ?? []) as Array<{ id: string; version_number: number; change_summary: string | null; created_at: string }>}
    />
  );
}
