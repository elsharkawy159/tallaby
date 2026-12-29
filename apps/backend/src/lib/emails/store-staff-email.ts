import { createElement } from "react";
import { db, sql } from "@workspace/db";
import { resolveEmailLocale, StoreStaffAddedEmail, storeStaffAddedSubject, type StoreStaffEmailRole } from "@workspace/emails";
import { EMAIL_TYPES } from "../email-delivery";
import { DASHBOARD_URL, joinUrl } from "./format";
import { sendOnce, type SendOnceResult } from "./send-once";

const ROLES: readonly StoreStaffEmailRole[] = ["manager", "orders", "products", "website", "media_buyer"];

/**
 * "<store> added you to its team" (ROADMAP.md F-09c, 0212). The dashboard
 * posts the new row's id after the add commits; the row is re-read here: it
 * must still be open (pending or active) in a live store, and the address is
 * the row's own email, never one from the request. One email per row.
 */
export async function sendStoreStaffAdded(input: { staffId: string; locale?: string | undefined }): Promise<SendOnceResult> {
  const rows = [
    ...((await db.execute(sql`
      SELECT ss.email, ss.role, s.name AS store_name
        FROM store_staff ss
        JOIN stores s ON s.id = ss.store_id AND s.seller_id = ss.seller_id AND s.deleted_at IS NULL
       WHERE ss.id = ${input.staffId}::uuid
         AND ss.status IN ('pending', 'active')
    `)) as Iterable<{ email: string | null; role: string | null; store_name: string | null }>),
  ];
  const row = rows[0];
  const role = ROLES.find((r) => r === row?.role);
  if (!row?.email || !role) return { status: "skipped", reason: "not_found" };

  const locale = resolveEmailLocale(input.locale);
  const storeName = (row.store_name ?? "").trim() || "Tallaby";
  return sendOnce({
    emailType: EMAIL_TYPES.storeStaffAdded,
    referenceId: input.staffId,
    recipient: row.email,
    subject: storeStaffAddedSubject(storeName, locale),
    content: createElement(StoreStaffAddedEmail, { locale, storeName, role, dashboardUrl: joinUrl(DASHBOARD_URL, "/") }),
    metadata: { role },
  });
}
