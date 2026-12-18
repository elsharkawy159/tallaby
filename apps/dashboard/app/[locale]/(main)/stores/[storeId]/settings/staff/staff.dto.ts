import { z } from "zod";
import { STAFF_EMAIL_MAX_LENGTH, STAFF_ROLES, type StaffErrorCode, type StaffRole } from "@workspace/lib/staff";

/**
 * Store settings › Staff (ROADMAP.md F-09c): the owner's inputs. The store
 * comes as its own argument and is checked against the session (requireStore);
 * the email is normalised and re-checked by @workspace/lib/staff, and every id
 * is re-checked against that store in SQL. Never a seller id from the client.
 */
export const staffRoleSchema = z.enum(STAFF_ROLES);

export const addStaffInputSchema = z
  .object({
    email: z.string().trim().min(3).max(STAFF_EMAIL_MAX_LENGTH),
    role: staffRoleSchema,
  })
  .strict();

export const changeStaffRoleInputSchema = z.object({ staffId: z.string().uuid(), role: staffRoleSchema }).strict();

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
  status: "pending" | "active";
};
