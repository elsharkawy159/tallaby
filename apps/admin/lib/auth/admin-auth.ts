import { cache } from "react";
import { createClient } from "@/supabase/server";
import type {
  AdminUser,
  AdminRole,
  AdminPermissions,
} from "./middleware-types";
import { getAdminPermissions, hasPermission } from "./middleware-utils";

/**
 * The raw Supabase auth user for this request, fetched at most once.
 *
 * `auth.getUser()` is a network call to the Supabase Auth API, not a cookie
 * read, so it has to be memoized rather than repeated per guard.
 */
export const getAuthUser = cache(async () => {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    return error ? null : user;
  } catch (error) {
    // A timed-out/unreachable Supabase Auth call throws rather than
    // resolving with `error` set — treat it the same as "no user" so a
    // network blip fails closed instead of throwing out of every one of
    // this function's ~65 call sites.
    console.error("[admin-auth] getAuthUser failed:", error);
    return null;
  }
});

/**
 * Server-side function to get the current admin user
 * This should be used in Server Components and Server Actions
 *
 * Wrapped in React.cache so the ~65 call sites that guard a Server Component
 * or Server Action share ONE result per request. Each call costs two Supabase
 * round-trips (auth.getUser + the profile select); a single dashboard render
 * calls it from the layout, the page, and each data function, so without
 * memoization one page load spent most of its time re-authenticating. The
 * cache is request-scoped — it never leaks one user's session into another's.
 */
export const getCurrentAdminUser = cache(async (): Promise<AdminUser> => {
  const supabase = await createClient();
  const user = await getAuthUser();

  if (!user) {
    throw new Error("User not authenticated");
  }

  // supabase-js goes through PostgREST, which queries literal column names —
  // the actual columns are snake_case (is_verified, full_name, ...); the
  // previous camelCase selectors matched no column, so `data` came back
  // null/undefined for every field, making every admin look unverified.
  // Aliased here (alias:column) so the returned shape still matches AdminUser.
  const { data: userProfile, error: profileError } = await supabase
    .from("users")
    .select(
      "id, email, role, isVerified:is_verified, fullName:full_name, createdAt:created_at, updatedAt:updated_at",
    )
    .eq("id", user.id)
    .single();

  if (profileError || !userProfile) {
    throw new Error("User profile not found");
  }

  const adminRoles: AdminRole[] = ["admin", "super_admin", "moderator"];
  if (!adminRoles.includes(userProfile.role as AdminRole)) {
    throw new Error("Insufficient permissions");
  }

  if (!userProfile.isVerified) {
    throw new Error("Account not verified");
  }

  return userProfile as AdminUser;
});

/**
 * Server-side function to check if user has specific permission
 */
export const checkAdminPermission = async (
  permission: keyof AdminPermissions,
): Promise<boolean> => {
  try {
    const user = await getCurrentAdminUser();
    return hasPermission(user.role, permission);
  } catch {
    return false;
  }
};

/**
 * Server-side function to get admin permissions for current user
 */
export const getCurrentAdminPermissions =
  async (): Promise<AdminPermissions> => {
    const user = await getCurrentAdminUser();
    return getAdminPermissions(user.role);
  };

/**
 * Server-side function to check for super admin rights. `admin` has every
 * super_admin right (owner, 2026-11-20), so it passes too.
 */
export const isSuperAdmin = async (): Promise<boolean> => {
  try {
    const user = await getCurrentAdminUser();
    return ["admin", "super_admin"].includes(user.role);
  } catch {
    return false;
  }
};

/**
 * Server-side function to check if user is admin or higher
 */
export const isAdminOrHigher = async (): Promise<boolean> => {
  try {
    const user = await getCurrentAdminUser();
    return ["admin", "super_admin"].includes(user.role);
  } catch {
    return false;
  }
};

/**
 * Server-side function to validate admin access for specific operations
 */
export const validateAdminAccess = async (
  requiredPermission?: keyof AdminPermissions,
  requiredRole?: AdminRole,
): Promise<AdminUser> => {
  const user = await getCurrentAdminUser();

  if (requiredPermission && !hasPermission(user.role, requiredPermission)) {
    // Some actions show this text. The first words are matched elsewhere.
    throw new Error("Insufficient permissions: your admin role can't do this.");
  }

  if (requiredRole) {
    // admin ranks with super_admin: it has every super_admin right
    // (owner, 2026-11-20).
    const roleHierarchy: Record<AdminRole, number> = {
      moderator: 1,
      admin: 2,
      super_admin: 2,
    };

    if (roleHierarchy[user.role] < roleHierarchy[requiredRole]) {
      throw new Error(`Insufficient role: ${requiredRole} required`);
    }
  }

  return user;
};

/**
 * Server-side function to get admin user with optional permission check
 */
export const getAdminUserWithPermission = async (
  permission?: keyof AdminPermissions,
): Promise<AdminUser> => {
  return validateAdminAccess(permission);
};

/**
 * Server-side function to check if user can manage other users
 */
export const canManageUsers = async (): Promise<boolean> => {
  return checkAdminPermission("canManageUsers");
};

/**
 * Server-side function to check if user can manage products
 */
export const canManageProducts = async (): Promise<boolean> => {
  return checkAdminPermission("canManageProducts");
};

/**
 * Server-side function to check if user can manage orders
 */
export const canManageOrders = async (): Promise<boolean> => {
  return checkAdminPermission("canManageOrders");
};

/**
 * Server-side function to check if user can manage settings
 */
export const canManageSettings = async (): Promise<boolean> => {
  return checkAdminPermission("canManageSettings");
};

/**
 * Server-side function to check if user can view analytics
 */
export const canViewAnalytics = async (): Promise<boolean> => {
  return checkAdminPermission("canViewAnalytics");
};

/**
 * Server-side function to check if user can manage roles
 */
export const canManageRoles = async (): Promise<boolean> => {
  return checkAdminPermission("canManageRoles");
};
