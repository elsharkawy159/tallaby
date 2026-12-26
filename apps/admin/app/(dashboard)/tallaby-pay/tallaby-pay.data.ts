// Read-only, for the Server Component pages; deliberately not "use server".
import { connection } from "next/server";
import { logServerError } from "@workspace/db/log";
import { listAdminAuditForAdmin } from "@workspace/lib/admin/server";
import {
  getTallabyPayAdminOverview,
  getTallabyPayQueueCounts,
  getTallabyPayRefundQueue,
  getTallabyPaySettings,
  listTallabyPayAdminSales,
  listTallabyPayAdminWallets,
  listTallabyPayKyc,
  listTallabyPayPayoutHistory,
  listTallabyPayPayoutQueue,
} from "@workspace/lib/tallaby-pay/server";
import { validateAdminAccess } from "@/lib/auth/admin-auth";

/**
 * Admin › Tallaby Pay reads (ROADMAP.md F-100g). Money data: never cached
 * (rule 8). Each loader checks the admin's permission first and returns
 * `{ error }` instead of throwing, so a page can say what went wrong (most
 * often: 0175 is not applied on this database yet).
 */

type Loaded<T> = { data: T; error: null } | { data: null; error: "forbidden" | "failed" };

type Permission = Parameters<typeof validateAdminAccess>[0];

async function load<T>(label: string, read: () => Promise<T>, permission: Permission = "canManageUsers"): Promise<Loaded<T>> {
  // A prefetch stops here: a session check cut short there would read as "forbidden".
  await connection();
  try {
    await validateAdminAccess(permission);
  } catch {
    return { data: null, error: "forbidden" };
  }
  try {
    return { data: await read(), error: null };
  } catch (error) {
    logServerError("admin", `tallaby pay ${label} load failed`, {}, error);
    return { data: null, error: "failed" };
  }
}

export const loadTallabyPayOverview = (range: Parameters<typeof getTallabyPayAdminOverview>[0]) =>
  load("overview", () => getTallabyPayAdminOverview(range));

export const loadTallabyPaySales = (args: Parameters<typeof listTallabyPayAdminSales>[0]) =>
  load("sales", () => listTallabyPayAdminSales(args));

export const loadTallabyPayPayoutQueue = () => load("payout queue", () => listTallabyPayPayoutQueue());

export const loadTallabyPayPayoutHistory = (page: number) => load("payout history", () => listTallabyPayPayoutHistory(page));

export const loadTallabyPayRefunds = () => load("refunds", () => getTallabyPayRefundQueue());

export const loadTallabyPayKyc = (view: "submitted" | "reviewed") => load("kyc", () => listTallabyPayKyc(view));

export const loadTallabyPayWallets = (args: Parameters<typeof listTallabyPayAdminWallets>[0]) =>
  load("wallets", () => listTallabyPayAdminWallets(args));

/** The settings and who last changed them (the audit log). */
export const loadTallabyPaySettings = () =>
  load(
    "settings",
    async () => {
      const settings = await getTallabyPaySettings();
      const { rows } = await listAdminAuditForAdmin({ action: "tallaby_pay_settings_updated", sellerId: null, scope: null, q: null, page: 1 });
      const last = rows[0];
      return { settings, lastChange: last ? { at: last.createdAt, by: last.actorName } : null };
    },
    "canManageSettings",
  );

export const loadTallabyPayQueueCounts = () => load("queue counts", () => getTallabyPayQueueCounts());
