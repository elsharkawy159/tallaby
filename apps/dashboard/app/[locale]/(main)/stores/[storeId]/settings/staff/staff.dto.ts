import { z } from "zod";
import { STAFF_EMAIL_MAX_LENGTH, STAFF_ROLES, type StaffErrorCode, type StaffRole, type StaffSwitch } from "@workspace/lib/staff";

/**
 * Store settings › Team members (ROADMAP.md F-09c, F-196): the owner's inputs. The store
 * comes as its own argument and is checked against the session (requireStore);
 * the email is normalised and re-checked by @workspace/lib/staff, and every id
 * is re-checked against that store in SQL. Never a seller id from the client.
 */
export const staffRoleSchema = z.enum(STAFF_ROLES);
/** Omitted: the role's own. The service keeps only the keys it knows; at least one. */
const switchesSchema = z.array(z.string().max(40)).min(1).max(60).optional();

export const addStaffInputSchema = z
  .object({
    email: z.string().trim().min(3).max(STAFF_EMAIL_MAX_LENGTH),
    role: staffRoleSchema,
    switches: switchesSchema,
  })
  .strict();

export const changeStaffAccessInputSchema = z.object({ staffId: z.string().uuid(), role: staffRoleSchema, switches: switchesSchema }).strict();

export const removeStaffInputSchema = z.object({ staffId: z.string().uuid() }).strict();

/** Error keys under `storeStaff.errors` in the messages. */
export type StaffActionError =
  | "invalidEmail"
  | "invalidRole"
  | "notFound"
  | "ownEmail"
  | "alreadyMember"
  | "seatLimit"
  | "tooManyStores"
  | "readOnly"
  | "rateLimited"
  | "dailyLimit"
  | "unavailable"
  | "generic";

export type StaffActionResult<T extends object = object> = ({ success: true } & T) | { success: false; error: StaffActionError };

const ERROR_KEYS: Record<StaffErrorCode, StaffActionError> = {
  invalid_email: "invalidEmail",
  invalid_role: "invalidRole",
  store_not_found: "notFound",
  not_found: "notFound",
  own_email: "ownEmail",
  already_member: "alreadyMember",
  seat_limit: "seatLimit",
  too_many_stores: "tooManyStores",
  rate_limited: "dailyLimit",
};

export function staffErrorKey(code: StaffErrorCode): StaffActionError {
  return ERROR_KEYS[code] ?? "generic";
}

/** What the page shows of one member: no user id, no seller id. */
export type StaffMemberView = {
  id: string;
  email: string;
  name: string | null;
  role: StaffRole;
  switches: readonly StaffSwitch[];
  /** The owner changed this person's switches. */
  custom: boolean;
  status: "pending" | "active";
};
