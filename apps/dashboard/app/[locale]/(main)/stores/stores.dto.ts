import type { StaffRole } from "@workspace/lib/staff";

/** Error keys live under `stores.errors` in the messages. */
export type StoreErrorKey =
  | "limitReached"
  | "subdomainTaken"
  | "invalidSubdomain"
  | "invalidInput"
  | "industryRequired"
  | "nicheRequired"
  | "primaryStore"
  | "primaryStoreDelete"
  | "nameMismatch"
  | "readOnly"
  | "notFound"
  | "forbidden"
  | "rateLimited"
  | "generic";

export type StoreActionResult<T> = { success: true; data: T } | { success: false; error: StoreErrorKey };

/** What the /stores page renders for one store (no internal fields). */
export type StoreCardData = {
  id: string;
  name: string;
  subdomain: string;
  customDomain: string | null;
  isPrimary: boolean;
  status: string;
  siteStatus: string;
  logoUrl: string | null;
  createdAt: string;
};

/** A store the seller deleted and can still restore. */
export type DeletedStoreData = { id: string; name: string; subdomain: string; logoUrl: string | null; restoreUntil: string };

/** A store shared with the user on /stores (F-09c): no owner ids. */
export type SharedStoreCardData = {
  id: string;
  name: string;
  subdomain: string;
  status: string;
  role: StaffRole;
  /** The first page the role may open (staffLandingPath). */
  href: string;
};

export type LeaveSharedStoreResult = { success: true } | { success: false; error: "notFound" | "rateLimited" | "unavailable" | "generic" };
