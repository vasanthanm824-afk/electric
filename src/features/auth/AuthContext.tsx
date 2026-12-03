'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { mergeGuestCartToUser } from '@/services/cartService';
import { fetchProfile } from '@/services/profileService';
import { useCartDataStore } from '@/stores/cartDataStore';
import { useGuestCartStore } from '@/stores/guestCartStore';
import { useUiStore } from '@/stores/uiStore';
import type { Profile } from '@/types/store';
import { AuthContext, type AuthContextValue } from './authContextInstance';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdminRole, setIsAdminRole] = useState(false);
  const [isApprovedWholesale, setIsApprovedWholesale] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const mergedForUserRef = useRef<string | null>(null);
  const pushToast = useUiStore((s) => s.pushToast);

  const loadAccountMeta = useCallback(async (userId: string) => {
    try {
      const [prof, roleRes, wsRes] = await Promise.all([
        fetchProfile(userId),
        supabase
          .from('user_roles')
          .select('role_key')
          .eq('user_id', userId)
          .eq('is_active', true)
          .maybeSingle(),
        supabase
          .from('wholesale_applications')
          .select('status')
          .eq('user_id', userId)
          .maybeSingle(),
      ]);
      setProfile(prof);
      setIsAdminRole(Boolean(roleRes.data) || prof?.role === 'admin');
      setIsApprovedWholesale(wsRes.data?.status === 'approved');
    } catch (err) {
      console.error('Failed to load profile:', err);
    }
  }, []);

  const syncGuestCartIfNeeded = useCallback(
    async (userId: string) => {
      if (mergedForUserRef.current === userId) return;
      mergedForUserRef.current = userId;
      const guestItems = useGuestCartStore.getState().items;
      if (guestItems.length > 0) {
        try {
          await mergeGuestCartToUser(userId, guestItems);
          useGuestCartStore.getState().clear();
          pushToast({
            title: 'Cart synced',
            description: 'Your guest cart items were merged into your account.',
            variant: 'success',
          });
        } catch (err) {
          console.error('Failed to merge guest cart:', err);
        }
      }
      await Promise.all([
        useCartDataStore.getState().loadUserCart(userId),
        useCartDataStore.getState().loadWishlist(userId),
      ]);
    },
    [pushToast],
  );

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session?.user) {
        await Promise.all([
          loadAccountMeta(data.session.user.id),
          syncGuestCartIfNeeded(data.session.user.id),
        ]);
      } else {
        const guestIds = useGuestCartStore.getState().items.map((i) => i.productId);
        if (guestIds.length > 0) {
          await useCartDataStore.getState().loadGuestProducts(guestIds);
        }
      }
      if (active) setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        void loadAccountMeta(nextSession.user.id);
        void syncGuestCartIfNeeded(nextSession.user.id);
      } else {
        setProfile(null);
        setIsAdminRole(false);
        setIsApprovedWholesale(false);
        mergedForUserRef.current = null;
        useCartDataStore.getState().clearUserData();
      }
      setIsLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAccountMeta, syncGuestCartIfNeeded]);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadAccountMeta(session.user.id);
    }
  }, [loadAccountMeta, session?.user]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setIsAdminRole(false);
    setIsApprovedWholesale(false);
    mergedForUserRef.current = null;
    useCartDataStore.getState().clearUserData();
    pushToast({ title: 'Signed out', variant: 'info' });
  }, [pushToast]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      isLoading,
      isAdmin: isAdminRole || profile?.role === 'admin',
      isApprovedWholesale,
      refreshProfile,
      signOut,
    }),
    [session, profile, isLoading, isAdminRole, isApprovedWholesale, refreshProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
