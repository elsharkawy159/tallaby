/**
 * The cases that wait for an admin (ROADMAP.md F-202d, 0261): the one place that says which
 * are open. Admin › Conflicts lists and decides them, Admin › To do counts them. Only reads.
 * Server-only.
 */
import { sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { CASE_KINDS, type CaseKind } from "./requests.lib";

/** Not one who deleted their account, whatever became of the deletion since. */
const notDeleted = (sellerId: SQL) => sql`NOT EXISTS (SELECT 1 FROM seller_account_deletions gone WHERE gone.seller_id = ${sellerId} AND gone.status <> 'cancelled')`;
const undecided = (kind: SQL, merchantId: SQL, subjectId: SQL) =>
  sql`NOT EXISTS (SELECT 1 FROM sales_case_decisions done WHERE done.merchant_account_id = ${merchantId} AND done.kind = ${kind} AND done.subject_id = ${subjectId})`;

/** A store's phone as the key of a lead has it: the forms `isPhoneOfMerchant` (leads) looks for. */
export const phoneKeySql = (phone: SQL) => sql`CASE left(${phone}, 1) WHEN '+' THEN substr(${phone}, 2) WHEN '0' THEN '20' || substr(${phone}, 2) ELSE ${phone} END`;

/** Each selects, in this order: kind, subject_id, merchant_id, member_id, since. With `merchant_id` NULL, `readCases` looks for the merchant. */
const SOURCES: Record<CaseKind, SQL> = {
  conflict: sql`
    SELECT 'conflict' AS kind, a.merchant_account_id AS subject_id, a.merchant_account_id AS merchant_id, a.conflict_member_id AS member_id, a.registered_at AS since
      FROM merchant_acquisitions a
     WHERE a.conflict_member_id IS NOT NULL AND a.conflict_decided_at IS NULL AND ${notDeleted(sql`a.merchant_account_id`)}`,
  // No case when the lead says who registered already: its email did, and `claimsFor` judged it.
  phone_match: sql`
    SELECT 'phone_match', l.id, s.id, l.owner_member_id, greatest(l.created_at, s.created_at)
      FROM sales_leads l
      JOIN sellers s ON ${phoneKeySql(sql`s.support_phone`)} = l.phone_key
      JOIN sales_members m ON m.id = l.owner_member_id AND m.status <> 'ended'
      LEFT JOIN merchant_acquisitions a ON a.merchant_account_id = s.id
     WHERE l.phone_key IS NOT NULL AND l.merchant_account_id IS NULL AND l.forgotten_at IS NULL
       AND a.owner_member_id IS DISTINCT FROM l.owner_member_id
       AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = s.id AND lower(u.email) = l.email_key)
       AND ${undecided(sql`'phone_match'`, sql`s.id`, sql`l.id`)} AND ${notDeleted(sql`s.id`)}`,
  request: sql`
    SELECT 'request', r.id, NULL::uuid, r.member_id, r.created_at
      FROM sales_merchant_requests r
     WHERE r.state = 'open' AND r.forgotten_at IS NULL`,
  left: sql`
    SELECT 'left', m.id, a.merchant_account_id, m.id, greatest((m.ended_on + 1)::timestamp AT TIME ZONE 'Africa/Cairo', a.registered_at)
      FROM sales_members m
      JOIN merchant_acquisitions a ON a.owner_member_id = m.id
     WHERE m.status = 'ended'
       AND NOT EXISTS (SELECT 1 FROM merchant_first_payments f WHERE f.merchant_account_id = a.merchant_account_id)
       AND ${undecided(sql`'left'`, sql`a.merchant_account_id`, sql`m.id`)} AND ${notDeleted(sql`a.merchant_account_id`)}`,
};

/** The open cases of these kinds, as one query of (kind, subject_id, merchant_id, member_id, since). */
export function openCases(kinds: readonly CaseKind[] = CASE_KINDS): SQL {
  // The first names the columns.
  const named = sql`SELECT NULL::text AS kind, NULL::uuid AS subject_id, NULL::uuid AS merchant_id, NULL::uuid AS member_id, NULL::timestamptz AS since WHERE false`;
  return sql.join([named, ...kinds.map((kind) => SOURCES[kind])], sql` UNION ALL `);
}
