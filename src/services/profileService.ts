import { supabase } from '../lib/supabase';
import type { Address, Profile } from '../types/store';

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function updateProfile(
  userId: string,
  payload: { full_name: string; phone: string | null },
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: payload.full_name,
      phone: payload.phone,
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function fetchAddresses(userId: string): Promise<Address[]> {
  const { data, error } = await supabase
    .from('addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export interface AddressInput {
  id?: string;
  full_name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

export async function saveAddress(userId: string, input: AddressInput): Promise<Address> {
  if (input.is_default) {
    const { error: resetErr } = await supabase
      .from('addresses')
      .update({ is_default: false })
      .eq('user_id', userId);
    if (resetErr) throw resetErr;
  }

  const row = {
    user_id: userId,
    full_name: input.full_name,
    phone: input.phone,
    line1: input.line1,
    line2: input.line2 || null,
    city: input.city,
    state: input.state,
    pincode: input.pincode,
    is_default: input.is_default,
  };

  if (input.id) {
    const { data, error } = await supabase
      .from('addresses')
      .update(row)
      .eq('id', input.id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase.from('addresses').insert(row).select('*').single();
  if (error) throw error;
  return data;
}

export async function deleteAddress(userId: string, addressId: string): Promise<void> {
  const { error } = await supabase
    .from('addresses')
    .delete()
    .eq('id', addressId)
    .eq('user_id', userId);
  if (error) throw error;
}
