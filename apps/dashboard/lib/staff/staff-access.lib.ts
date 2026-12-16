/**
 * Pure helpers of the dashboard side of per-store staff (ROADMAP.md F-09c,
 * docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0).
 */
import { roleHas, type StaffRole } from "@workspace/lib/staff";

/** Owner statuses whose stores their staff can see (checkSellerAccess's allowed set). */
export const SHARED_OWNER_STATUSES: ReadonlySet<string> = new Set(["approved", "restricted"]);

/**
 * The first page a staff member may open in a shared store. F-09d opens the
 * store areas one at a time; each opened area goes first here for the roles
 * that may use it, else the "Shared store" page.
 */
export function staffLandingPath(storeId: string, role: StaffRole): string {
  if (roleHas(role, "orders.view")) return `/stores/${storeId}/orders`;
  if (roleHas(role, "products.manage")) return `/stores/${storeId}/products`;
  if (roleHas(role, "website.manage")) return `/stores/${storeId}/website`;
  return `/stores/${storeId}/team-access`;
}

/** True for Postgres' undefined_table (42P01), however the driver wraps it: 0212 not applied yet. */
export function isStaffTableMissing(error: unknown): boolean {
  const e = error as { code?: unknown; cause?: { code?: unknown } } | null;
  return (e?.cause?.code ?? e?.code) === "42P01";
}

export function pgCode(error: unknown): string {
  const e = error as { code?: unknown; cause?: { code?: unknown } } | null;
  const code = e?.cause?.code ?? e?.code;
  return typeof code === "string" ? code : error instanceof Error ? error.name : "unknown";
}
