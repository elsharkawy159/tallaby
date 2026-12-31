/**
 * Pure helpers of per-store staff (ROADMAP.md F-09b). Edge-safe.
 */
import type { StaffPermission, StaffRole, StaffSwitch } from "./permissions";

export const STAFF_EMAIL_MAX_LENGTH = 254;

/** Shared stores one email may hold at once, pending or active (sanity cap, design note §0.4). */
export const MAX_SHARED_STORES_PER_MEMBER = 25;

/** Staff adds one owner account may make in 24 hours (each can send an email), counted from seller_audit_log. */
export const MAX_STAFF_ADDS_PER_DAY = 20;

export const STAFF_STATUSES = ["pending", "active", "removed", "left"] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

/** Statuses that hold a seat and block a second row for the same store and email. */
export const OPEN_STAFF_STATUSES = ["pending", "active"] as const satisfies readonly StaffStatus[];

export type StaffErrorCode =
  | "invalid_email"
  | "invalid_role"
  | "store_not_found"
  | "not_found"
  | "own_email"
  | "already_member"
  | "seat_limit"
  | "too_many_stores"
  | "rate_limited";

export type StaffResult<T extends object = object> = ({ ok: true } & T) | { ok: false; code: StaffErrorCode };

// One "@", no spaces, a dot in the domain. Deliverability is the email's job.
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** Trimmed and lower-cased, or null when it isn't a plausible email. */
export function normalizeStaffEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  if (email.length < 3 || email.length > STAFF_EMAIL_MAX_LENGTH) return null;
  return EMAIL_RE.test(email) ? email : null;
}

/**
 * Seats used by an owner account: distinct emails among its open memberships.
 * The same person in two stores takes one seat.
 */
export function countStaffSeats(rows: Iterable<{ email: string; status: string }>): number {
  const emails = new Set<string>();
  for (const row of rows) {
    if ((OPEN_STAFF_STATUSES as readonly string[]).includes(row.status)) emails.add(row.email.toLowerCase());
  }
  return emails.size;
}

/**
 * Whether adding `email` fits the seat limit: an email that already holds a
 * seat never needs a new one.
 */
export function fitsStaffSeats(input: { seatsUsed: number; emailHasSeat: boolean; maxStaff: number }): boolean {
  return input.emailHasSeat || input.seatsUsed < input.maxStaff;
}

export type StoreStaffMember = {
  id: string;
  storeId: string;
  email: string;
  role: StaffRole;
  /** What is on for this person: their own switches, or the role's. */
  switches: readonly StaffSwitch[];
  /** The owner changed the switches: they no longer follow the role. */
  custom: boolean;
  status: "pending" | "active";
  userId: string | null;
  /** The linked user's name, when they have one. */
  name: string | null;
  createdAt: string;
  linkedAt: string | null;
};

export type StaffMembership = {
  storeId: string;
  storeName: string;
  subdomain: string;
  /** stores.status: active | archived | suspended */
  storeStatus: string;
  role: StaffRole;
  permissions: readonly StaffPermission[];
  ownerSellerId: string;
  /** sellers.status of the owner: pending | approved | suspended | restricted */
  ownerStatus: string | null;
  /** The owner's plan and its dates, to tell what the store may use (F-204). Never sent to the staff member. */
  ownerPlan: { plan: string | null; planExpiresAt: string | null; planGraceUntil: string | null } | null;
};

export type ActiveMembership = {
  id: string;
  role: StaffRole;
  permissions: readonly StaffPermission[];
  /** The store owner's seller id. */
  sellerId: string;
  storeStatus: string;
  ownerStatus: string | null;
};
