/**
 * The merchants an employee brought, and those of a manager's team (ROADMAP.md F-202d, phase 6;
 * spec, sections 5 and 8). Nothing here reads a shopper, a sales amount or a payment's amount, and
 * nothing it answers says who else had a merchant, or has a claim to one. Server-only.
 */
import { db, salesMembers, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { COUNTED_ORDER } from "../../admin/counted-order.server";
import { isUuid } from "../../admin/saas.lib";
import { effectivePlanId } from "../../billing/billing.lib";
import { trialEndSql } from "../../billing/order-lock.server";
import { merchantNameSql } from "../../referrals/referrals.server";
import { escapeLikePattern } from "../../souq/souq-search.lib";
import { withoutValues, type Queryable } from "../access.server";
import { notDeleted, phoneKeySql } from "../cases.server";
import { paidTooLittle } from "../first-payment.server";
import { leadSearch, searchWords, type LeadResult } from "../leads/leads.lib";
import { SALES_MERCHANT_STAGES, SALES_MERCHANTS_PAGE_SIZE, type SalesMerchant, type SalesMerchantCounts, type SalesMerchantsQuery, type SalesMerchantStage } from "./merchants.lib";
import { invalid, NOT_FOUND, teamReach, viewerWho } from "./month.server";

/** Whose merchants are read, as a condition on `sales_members`. Null: nobody's. */
async function reachOf(userId: string, { scope, memberId }: SalesMerchantsQuery, q: Queryable): Promise<SQL | null> {
  if (memberId !== undefined && !isUuid(memberId)) return null;
  if (scope === "own") {
    const viewer = await viewerWho(userId, ["merchants.own"], q);
    if (!viewer || viewer.status !== "active" || !viewer.employed || (memberId !== undefined && memberId !== viewer.id)) return null;
    return sql`${salesMembers.id} = ${viewer.id}`;
  }
  const team = await teamReach(userId, "merchants.team", q);
  if (!team || memberId === undefined) return team;
  const who = sql`${team} AND ${salesMembers.id} = ${memberId}`;
  const [found] = await q.select({ id: salesMembers.id }).from(salesMembers).where(who);
  return found ? who : null;
}

/** A name folded as `searchWords` folds what is typed. */
const foldedName = sql`translate(regexp_replace(lower(normalize(${merchantNameSql("s")}, NFKD)), '[\u0300-\u036f\u0640\u064b-\u065f\u0670]', '', 'g'), 'ٱةى', 'اهي')`;

/** Every word typed is somewhere in the name; or, where contacts are shown, the phone or the email starts like this. */
function searched(typed: string, withContacts: boolean): SQL {
  const words = searchWords(typed.slice(0, 100)).split(" ").filter(Boolean).slice(0, 6);
  const { phone = null, email = null } = (withContacts && leadSearch(typed)) || {};
  const starts = (column: SQL, text: string) => sql`${column} LIKE ${`${escapeLikePattern(text)}%`}`;
  const ways = [
    words.length ? sql`(${sql.join(words.map((word) => sql`strpos(${foldedName}, ${word}) > 0`), sql` AND `)})` : null,
    phone ? starts(phoneKeySql(sql`s.support_phone`), phone) : null,
    email ? starts(sql`lower(s.support_email)`, email) : null,
  ].filter((way) => way !== null);
  return ways.length ? sql`(${sql.join(ways, sql` OR `)})` : sql`false`;
}

type Row = Omit<SalesMerchant, "plan" | "contact" | "owner"> & {
  plan: string | null; planExpiresAt: string | null; planGraceUntil: string | null;
  phone: string | null; email: string | null; memberId: string; memberName: string;
};

/**
 * Somebody's own merchants, or those of a manager's team, by who has them today: a merchant who
 * moved is in the second person's list only, and what the first earned stays with the first. The
 * newest first. `counts` are of the search, whatever the stage; a deleted merchant is in `all`
 * only. `not_found`: the viewer has no such list, or the person asked for isn't within reach.
 */
export async function listSalesMerchants(userId: string, query: SalesMerchantsQuery, q: Queryable = db): Promise<LeadResult<{ rows: SalesMerchant[]; total: number; counts: SalesMerchantCounts }>> {
  const { scope, stage, page } = query;
  if (scope !== "own" && scope !== "team") return invalid("scope");
  if (stage !== undefined && !SALES_MERCHANT_STAGES.includes(stage)) return invalid("stage");
  const search = query.search?.trim();
  try {
    const who = await reachOf(userId, query, q);
    if (!who) return NOT_FOUND;
    const isOwn = scope === "own";
    const paid = sql`EXISTS (SELECT 1 FROM merchant_first_payments f WHERE f.merchant_account_id = a.merchant_account_id)`;
    const here = sql`(s.id IS NOT NULL AND ${notDeleted(sql`a.merchant_account_id`)})`;
    const reached = sql`
      SELECT a.merchant_account_id AS id, a.registered_at, ${salesMembers.id} AS member_id, ${salesMembers.name} AS member_name,
             CASE WHEN NOT ${here} THEN NULL
                  WHEN ${paid} THEN 'paying'
                  WHEN NOT EXISTS (SELECT 1 FROM stores st WHERE st.seller_id = s.id AND st.deleted_at IS NULL) THEN 'no_store'
                  WHEN now() < ${trialEndSql(sql`s.created_at`)} THEN 'trial'
                  ELSE 'no_payment' END AS stage
        FROM ${salesMembers}
        JOIN merchant_acquisitions a ON a.owner_member_id = ${salesMembers.id} AND a.owner_kind = 'employee'
        LEFT JOIN sellers s ON s.id = a.merchant_account_id
       WHERE ${who} ${search ? sql`AND ${here} AND ${searched(search, isOwn)}` : sql``}`;

    const counts: SalesMerchantCounts = { all: 0, no_store: 0, trial: 0, no_payment: 0, paying: 0 };
    for (const row of await q.execute<{ stage: SalesMerchantStage | null; merchants: number }>(sql`SELECT stage, count(*)::int AS merchants FROM (${reached}) reached GROUP BY stage`)) {
      counts.all += row.merchants;
      if (row.stage) counts[row.stage] = row.merchants;
    }
    const total = counts[stage ?? "all"];
    if (total === 0) return { ok: true, rows: [], total, counts };

    const last = Math.ceil(total / SALES_MERCHANTS_PAGE_SIZE);
    const shown = Math.min(Math.max(1, Math.trunc(page) || 1), last);
    const rows = await q.execute<Row>(sql`
      WITH shown AS MATERIALIZED (
        SELECT * FROM (${reached}) reached ${stage ? sql`WHERE stage = ${stage}` : sql``}
         ORDER BY registered_at DESC, id LIMIT ${SALES_MERCHANTS_PAGE_SIZE} OFFSET ${(shown - 1) * SALES_MERCHANTS_PAGE_SIZE})
      SELECT m.id AS "merchantId", coalesce(btrim(${merchantNameSql("s")}), '') AS name, m.stage IS NULL AS deleted, m.stage, m.registered_at AS "registeredAt",
             -- An admin may only have given a missing credit: then nobody else had them, and the source stays.
             CASE WHEN a.source LIKE 'partner%' OR (a.method = 'admin' AND (
                    SELECT bool_and(e.from_member_id IS NOT DISTINCT FROM m.member_id) FROM merchant_acquisition_events e WHERE e.merchant_account_id = m.id) IS NOT TRUE) THEN 'admin' ELSE a.source END AS source,
             coalesce(credit.payment, CASE WHEN f.merchant_account_id IS NOT NULL THEN 'elsewhere' WHEN ${paidTooLittle(sql`s.id`)} THEN 'below' ELSE 'none' END) AS payment,
             CASE WHEN credit.payment IS NOT NULL THEN f.credited_at END AS "paidAt", CASE WHEN credit.payment IS NOT NULL THEN f.kind END AS "paidWith",
             s.plan, s.plan_expires_at AS "planExpiresAt", s.plan_grace_until AS "planGraceUntil", s.support_phone AS phone, s.support_email AS email,
             EXISTS (SELECT 1 FROM stores st WHERE st.seller_id = s.id AND st.deleted_at IS NULL AND st.site_status = 'published') AS published,
             product.made AS products, bought.orders, greatest(au.last_sign_in_at, product.last_at, bought.last_at) AS "lastActivityAt",
             lead.id AS "leadId", CASE WHEN m.stage IS NOT NULL THEN coalesce(lead.industry, invite.industry) END AS industry,
             m.member_id AS "memberId", m.member_name AS "memberName"
        FROM shown m
        JOIN merchant_acquisitions a ON a.merchant_account_id = m.id
        -- Nothing is read of a merchant who deleted their account, also while the row is still there.
        LEFT JOIN sellers s ON s.id = m.id AND m.stage IS NOT NULL
        LEFT JOIN auth.users au ON au.id = s.id
        LEFT JOIN merchant_first_payments f ON f.merchant_account_id = m.id
        LEFT JOIN LATERAL (
          SELECT CASE c.state WHEN 'pending' THEN 'waiting' WHEN 'approved' THEN 'counted' ELSE 'rejected' END AS payment
            FROM sales_credits c WHERE c.merchant_account_id = m.id AND c.kind = 'paying' AND c.member_id = m.member_id
           ORDER BY c.state = 'rejected' LIMIT 1) credit ON true
        LEFT JOIN LATERAL (
          SELECT l.id, l.industry FROM sales_leads l
           WHERE l.merchant_account_id = s.id AND l.owner_member_id = m.member_id AND l.forgotten_at IS NULL
           ORDER BY l.id IS NOT DISTINCT FROM a.lead_id DESC, l.created_at DESC, l.id LIMIT 1) lead ON true
        LEFT JOIN LATERAL (
          SELECT i.industry FROM merchant_invites i
           WHERE i.merchant_account_id = s.id AND i.sender_kind = 'employee' AND i.sender_id = m.member_id AND i.industry IS NOT NULL
           ORDER BY i.created_at DESC LIMIT 1) invite ON true
        -- By when a product was added: a supplier's stock or an admin's edit changes it later.
        CROSS JOIN LATERAL (SELECT count(*) FILTER (WHERE p.deleted_at IS NULL)::int AS made, max(p.created_at) AS last_at FROM products p WHERE p.seller_id = s.id) product
        CROSS JOIN LATERAL (
          SELECT count(*)::int AS orders, max(o.created_at) AS last_at FROM orders o
           WHERE o.id IN (SELECT oi.order_id FROM order_items oi WHERE oi.seller_id = s.id AND oi.status IS DISTINCT FROM 'cancelled') AND ${COUNTED_ORDER}) bought
       ORDER BY m.registered_at DESC, m.id`);
    return { ok: true, rows: rows.map((row) => merchantOf(row, isOwn)), total, counts };
  } catch (error) {
    // A failed query's message has what was searched for.
    throw withoutValues(error);
  }
}

const iso = (at: string | null) => (at ? new Date(at).toISOString() : null);

function merchantOf({ plan, planExpiresAt, planGraceUntil, phone, email, memberId, memberName, ...row }: Row, isOwn: boolean): SalesMerchant {
  return {
    ...row,
    registeredAt: iso(row.registeredAt)!,
    paidAt: iso(row.paidAt),
    plan: effectivePlanId({ plan, planExpiresAt, planGraceUntil }),
    lastActivityAt: iso(row.lastActivityAt),
    contact: isOwn && !row.deleted ? { phone: phone || null, email: email || null } : null,
    owner: isOwn ? null : { memberId, name: memberName },
  };
}
