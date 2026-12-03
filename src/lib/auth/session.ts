import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import type {
  AdminPermissionKey,
  AdminRoleKey,
  Profile,
  WholesaleApplication,
  WholesaleTier,
} from '@/types/store';

export interface ServerSessionContext {
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  adminRole: AdminRoleKey | null;
  permissions: Record<AdminPermissionKey, boolean>;
  wholesaleApplication: WholesaleApplication | null;
  wholesaleTier: WholesaleTier | null;
  isApprovedWholesale: boolean;
}

const EMPTY_PERMISSIONS: Record<AdminPermissionKey, boolean> = {
  products: false,
  photos: false,
  inventory: false,
  orders: false,
  wholesale: false,
  customers: false,
  pricing: false,
  settings: false,
  roles: false,
  payments_config: false,
  delete_permanent: false,
  audit: false,
};

const FULL_ADMIN_PERMISSIONS: Record<AdminPermissionKey, boolean> = {
  products: true,
  photos: true,
  inventory: true,
  orders: true,
  wholesale: true,
  customers: true,
  pricing: true,
  settings: true,
  roles: true,
  payments_config: true,
  delete_permanent: true,
  audit: true,
};

export async function getServerSessionContext(): Promise<ServerSessionContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      user: null,
      profile: null,
      isAdmin: false,
      adminRole: null,
      permissions: { ...EMPTY_PERMISSIONS },
      wholesaleApplication: null,
      wholesaleTier: null,
      isApprovedWholesale: false,
    };
  }

  const [profileRes, userRoleRes, wholesaleRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('user_roles')
      .select('role_key, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle(),
    supabase.from('wholesale_applications').select('*').eq('user_id', user.id).maybeSingle(),
  ]);

  const profile = profileRes.data ?? null;
  const userRole = userRoleRes.data ?? null;
  const wholesaleApplication = wholesaleRes.data ?? null;

  let adminRole: AdminRoleKey | null = userRole?.role_key ?? null;
  if (!adminRole && profile?.role === 'admin') {
    adminRole = 'admin';
  }

  const isAdmin = Boolean(adminRole) || profile?.role === 'admin';
  let permissions = { ...EMPTY_PERMISSIONS };

  if (adminRole) {
    const { data: rp } = await supabase
      .from('role_permissions')
      .select('permissions')
      .eq('role_key', adminRole)
      .maybeSingle();

    if (rp?.permissions && typeof rp.permissions === 'object' && !Array.isArray(rp.permissions)) {
      const permsObj = rp.permissions as Record<string, unknown>;
      permissions = {
        products: Boolean(permsObj.products),
        photos: Boolean(permsObj.photos),
        inventory: Boolean(permsObj.inventory),
        orders: Boolean(permsObj.orders),
        wholesale: Boolean(permsObj.wholesale),
        customers: Boolean(permsObj.customers),
        pricing: Boolean(permsObj.pricing),
        settings: Boolean(permsObj.settings),
        roles: Boolean(permsObj.roles),
        payments_config: Boolean(permsObj.payments_config),
        delete_permanent: Boolean(permsObj.delete_permanent),
        audit: Boolean(permsObj.audit),
      };
    } else if (adminRole === 'super_admin' || adminRole === 'admin') {
      permissions = { ...FULL_ADMIN_PERMISSIONS };
    }
  } else if (profile?.role === 'admin') {
    permissions = { ...FULL_ADMIN_PERMISSIONS };
  }

  let wholesaleTier: WholesaleTier | null = null;
  const isApprovedWholesale = wholesaleApplication?.status === 'approved';
  if (isApprovedWholesale && wholesaleApplication.tier_id) {
    const { data: tierData } = await supabase
      .from('wholesale_tiers')
      .select('*')
      .eq('id', wholesaleApplication.tier_id)
      .maybeSingle();
    wholesaleTier = tierData ?? null;
  }

  return {
    user,
    profile,
    isAdmin,
    adminRole,
    permissions,
    wholesaleApplication,
    wholesaleTier,
    isApprovedWholesale,
  };
}

export async function requireAdminPermission(permission?: AdminPermissionKey): Promise<ServerSessionContext> {
  const ctx = await getServerSessionContext();
  if (!ctx.user || !ctx.isAdmin) {
    throw new Error('Unauthorized: Admin access required');
  }
  if (permission && !ctx.permissions[permission] && ctx.adminRole !== 'super_admin') {
    throw new Error(`Forbidden: Missing '${permission}' permission`);
  }
  return ctx;
}
