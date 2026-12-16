/**
 * Pure helpers of the dashboard side of per-store staff (ROADMAP.md F-09c,
 * docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0).
 */
import type { StaffRole } from "@workspace/lib/staff";

/** Owner statuses whose stores their staff can see (checkSellerAccess's allowed set). */
export const SHARED_OWNER_STATUSES: ReadonlySet<string> = new Set(["approved", "restricted"]);

/**
 * The first page a staff member may open in a shared store. Nothing but the
 * "Shared store" page is open to staff until F-09d opens the store areas one
 * at a time; each opened area then goes first here for the roles that may use it.
 */
export function staffLandingPath(storeId: string, _role: StaffRole): string {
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
