/**
 * Who may run the sales team (ROADMAP.md F-202d, 0247). Pages and actions of Admin ask
 * for a permission; `sales.compensation` includes `sales.manage`. Server-only.
 */
import { adminGrants, and, db, eq, inArray, users } from "@workspace/db";
import { isAdminWriteRole } from "../admin/admin.lib";
import { AdminActorError, assertAdminActor, type Queryable } from "../admin/guard.server";
import { pgCode } from "../partners/partners.server";

export type { Queryable };
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const SALES_PERMISSIONS = ["sales.manage", "sales.compensation"] as const;
export type SalesPermission = (typeof SALES_PERMISSIONS)[number];

/** What a function answers when it refuses. The page shows its own words for each. */
export type SalesErrorCode =
  | "not_allowed"
  /** An admin's own employee record, or their own access. */
  | "own_account"
  | "invalid"
  | "not_found"
  | "email_taken"
  | "employee_number_taken"
  | "manager_invalid"
  /** The person left. Only `bringBackMember` changes their row. */
  | "ended"
  | "not_ended"
  | "future_date"
  | "before_joining"
  /** Someone who came back can't start before their last day. */
  | "before_last_day"
  | "past_month"
  /** The plan of the running month: only with pay access, and a reason. */
  | "needs_pay_access"
  | "reason_missing"
  | "not_admin"
  | "last_holder";

export class SalesError extends Error {
  constructor(
    readonly code: SalesErrorCode,
    /** For `invalid`: where the mistakes are, never what was typed. */
    readonly fields?: string[],
  ) {
    super(code);
    this.name = "SalesError";
  }
}

export class SalesAccessError extends SalesError {
  constructor() {
    super("not_allowed");
    this.name = "SalesAccessError";
  }
}

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: SalesErrorCode; fields?: string[] };

/** Whether this person holds the permission now. A former or suspended admin holds none, whatever the table says. */
export async function hasGrant(q: Queryable, userId: string, permission: SalesPermission): Promise<boolean> {
  const enough: SalesPermission[] = permission === "sales.manage" ? ["sales.manage", "sales.compensation"] : ["sales.compensation"];
  const [row] = await q
    .select({ role: users.role, isVerified: users.isVerified, isSuspended: users.isSuspended })
    .from(adminGrants)
    .innerJoin(users, eq(users.id, adminGrants.userId))
    .where(and(eq(adminGrants.userId, userId), inArray(adminGrants.permission, enough)))
    .limit(1);
  return row !== undefined && isAdminWriteRole(row.role) && row.isVerified === true && row.isSuspended !== true;
}

/** Throws `SalesAccessError` unless the actor is an admin with the permission. Call it in the transaction of the write. */
export async function assertSalesAdmin(q: Queryable, actorId: string, permission: SalesPermission): Promise<void> {
  try {
    await assertAdminActor(q, actorId);
  } catch (error) {
    if (error instanceof AdminActorError) throw new SalesAccessError();
    throw error;
  }
  if (!(await hasGrant(q, actorId, permission))) throw new SalesAccessError();
}

const SAFE_ERROR = "SalesDataError";

/** A failed query's message, detail and cause carry the row, so also a salary the database copied: only the code goes on. */
export function withoutValues(error: unknown): Error {
  if (error instanceof SalesError || (error instanceof Error && error.name === SAFE_ERROR)) return error;
  const safe = new Error(`Could not read or save the sales team's data (${pgCode(error) ?? (error instanceof Error ? error.name : "unknown")})`);
  safe.name = SAFE_ERROR;
  return safe;
}

/**
 * One change by an admin: a transaction (a savepoint inside the caller's), the permission
 * checked in it, and a refusal as an answer. A refusal undoes everything `run` wrote.
 */
export async function salesChange<T extends object>(
  q: Queryable,
  actorId: string,
  permission: SalesPermission,
  run: (tx: Tx) => Promise<T>,
): Promise<Result<T>> {
  try {
    const done = await q.transaction(async (tx) => {
      await assertSalesAdmin(tx, actorId, permission);
      return run(tx);
    });
    return { ok: true, ...done };
  } catch (error) {
    if (error instanceof SalesError) return { ok: false, error: error.code, ...(error.fields && { fields: error.fields }) };
    throw withoutValues(error);
  }
}

/** The checked input, or `invalid` with the places of the mistakes. */
export function parseInput<T>(
  schema: { safeParse(input: unknown): { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[] }[] } } },
  input: unknown,
): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new SalesError("invalid", [...new Set(parsed.error.issues.map((issue) => issue.path.map(String).join(".")))]);
}
