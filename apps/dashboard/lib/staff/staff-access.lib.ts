/**
 * Pure helpers of the dashboard side of per-store staff (ROADMAP.md F-09c,
 * docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0).
 */
import type { StaffPermission } from "@workspace/lib/staff";

/** Owner statuses whose stores their staff can see (checkSellerAccess's allowed set). */
export const SHARED_OWNER_STATUSES: ReadonlySet<string> = new Set(["approved", "restricted"]);

const LANDINGS: readonly (readonly [StaffPermission, string])[] = [
  ["orders.view", "orders"],
  ["products.view", "products"],
  ["website.manage", "website"],
  ["marketing.view", "marketing/tools"],
  ["reports.view", "reports"],
];

/** The first page a staff member may open in a shared store, else the "Shared store" page. */
export function staffLandingPath(storeId: string, permissions: readonly StaffPermission[]): string {
  const path = LANDINGS.find(([permission]) => permissions.includes(permission))?.[1] ?? "team-access";
  return `/stores/${storeId}/${path}`;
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
