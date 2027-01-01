/**
 * Who may run the sales team (ROADMAP.md F-202d, 0247). Pages and actions of Admin ask
 * for a permission; `sales.compensation` includes `sales.manage`. Server-only.
 */
import { adminGrants, and, db, eq, inArray, sql, users } from "@workspace/db";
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
  /** Somebody whose manager the admin is would get the merchant, or has them now (ruling L-30). */
  | "own_team"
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
  /** The change would touch a month whose pay is final. */
  | "month_closed"
  /** The record already has its login. */
  | "has_login"
  /** The record's login was deleted: an admin checks the email and invites again first. */
  | "login_deleted"
  /** `sales_team_open` is off. */
  | "team_closed"
  /** The invitation: still being sent, sent less than ten minutes ago, perhaps sent, or not. */
  | "still_sending"
  | "sent_recently"
  | "maybe_sent"
  | "not_sent"
  | "not_admin"
  | "last_holder"
  /** The merchant's first payment isn't recorded: they haven't paid enough yet, or it waits for the daily repair. */
  | "no_payment"
  /** The merchant had paid before Tallaby recorded first payments. */
  | "paid_before_start"
  /** The merchant registered before Tallaby recorded where merchants come from. */
  | "before_start"
  /** The employee didn't work here on the day the merchant registered or paid. */
  | "not_employed"
  /** The merchant's account is the employee's own: same login, email or phone. */
  | "own_shop"
  /** A partner still earns from this merchant, and nobody approved rewarding both. */
  | "partner_earns"
  /** Somebody is already credited for this. */
  | "credit_exists"
  /** A rejected credit is reopened before it is approved. */
  | "credit_rejected"
  | "no_change"
  /** Another admin decided this case already. */
  | "case_decided"
  /** What the employee typed leads to no merchant, so there is nobody to give. */
  | "no_merchant"
  /** Somebody else saved it after this admin opened it. */
  | "changed";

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

/**
 * Changes to the sales team wait for each other. One change can touch several people (a
 * manager's team, a template for many, several calls in one transaction), and row locks
 * alone, taken in the order each page needs, would block two admins for good. This lock
 * always comes first, so whatever is read after it is still true when it is saved. It is
 * a handful of admins; reads and sign-ins don't wait for it.
 */
export async function lockTeam(tx: Tx): Promise<void> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('sales-team', 0))`);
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
      await lockTeam(tx);
      await assertSalesAdmin(tx, actorId, permission);
      return run(tx);
    });
    return { ok: true, ...done };
  } catch (error) {
    if (error instanceof SalesError) return { ok: false, error: error.code, ...(error.fields && { fields: error.fields }) };
    throw withoutValues(error);
  }
}

/**
 * The answer of a change, with everything it wrote undone: a preview runs the change itself,
 * so what it says is what saving will do.
 */
export async function undone<T extends object>(q: Queryable, run: (tx: Tx) => Promise<Result<T>>): Promise<Result<T>> {
  const stop = new Error("undone");
  let answer: Result<T> | undefined;
  await q
    .transaction(async (tx) => {
      answer = await run(tx);
      throw stop;
    })
    .catch((error) => {
      if (error !== stop) throw withoutValues(error);
    });
  return answer!;
}

/** One read by an admin: the permission checked first (null: any admin), and a refusal as an answer. */
export async function salesRead<T extends object>(q: Queryable, actorId: string, permission: SalesPermission | null, run: () => Promise<T>): Promise<Result<T>> {
  try {
    if (permission) await assertSalesAdmin(q, actorId, permission);
    else await assertAdminActor(q, actorId);
    return { ok: true, ...(await run()) };
  } catch (error) {
    if (error instanceof AdminActorError) return { ok: false, error: "not_allowed" };
    if (error instanceof SalesError) return { ok: false, error: error.code };
    throw withoutValues(error);
  }
}

/** The answer of a step inside a larger change: a refusal is thrown, so it undoes the steps before it too. */
export function must<T extends object>(result: Result<T>): { ok: true } & T {
  if (result.ok) return result;
  throw new SalesError(result.error, result.fields);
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
