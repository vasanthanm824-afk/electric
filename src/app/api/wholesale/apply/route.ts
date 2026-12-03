import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { wholesaleApplicationSchema } from '@/lib/validation/schemas';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to submit a wholesale application.' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = wholesaleApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid business details' },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from('wholesale_applications')
      .upsert(
        {
          user_id: user.id,
          ...parsed.data,
          gstin: parsed.data.gstin.toUpperCase(),
          status: 'pending',
        },
        { onConflict: 'user_id' },
      )
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ application: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to submit application' },
      { status: 500 },
    );
  }
}
