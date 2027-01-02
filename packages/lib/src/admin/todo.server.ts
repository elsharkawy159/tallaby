/**
 * Admin › To do reads (ROADMAP.md F-156d). Each type of work has one source
 * query; its count and its rows are both made from it, so they always agree.
 * Read-only and never cached: these are work queues, some about money. Callers
 * check the admin session and guard each source, so one failing query hides
 * only its own rows.
 */
import { db, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { OPEN_FULFILLMENT_STATUSES } from "../fulfillment/queue";
import { openCases } from "../sales/cases.server";
import { CLEANUP_FAILED_KEYS } from "../sales/side-save.server";
import { MANUAL_TOP_UP_METHODS } from "../store-wallet/top-up.lib";
import { TALLABY_PAY_WAITING } from "../tallaby-pay/admin.server";
import { FREELANCER_SERVICE_SINCE, FREELANCER_SERVICE_WAITING, RATING_REPORT_WAITING } from "./freelancers-admin.server";
import type { Queryable } from "./guard.server";
import { TALENT_REVIEW_WAITING } from "./talent-jobs-admin.server";
import type { TodoItem, TodoType } from "./todo.lib";

const list = (values: readonly string[]) => sql.join(values.map((value) => sql`${value}`), sql`, `);

/** Every source selects these, in this order: id, seller_id, store_id, since, data. */
const SOURCES: Record<TodoType, SQL> = {
  top_up: sql`
    SELECT id::text AS id, seller_id, NULL::uuid AS store_id, created_at AS since,
      jsonb_build_object('amount', amount::text, 'method', provider) AS data
    FROM seller_wallet_top_ups
    WHERE status = 'pending' AND provider IN (${list(MANUAL_TOP_UP_METHODS)})`,
  pay_payout: sql`
    SELECT id::text AS id, seller_id, store_id, created_at AS since, jsonb_build_object('amount', amount::text) AS data
    FROM tallaby_pay_payouts WHERE ${TALLABY_PAY_WAITING.payout}`,
  pay_refund: sql`
    SELECT s.id::text AS id, s.seller_id, s.store_id, s.refund_requested_at AS since,
      jsonb_build_object('amount', s.gross::text, 'orderNumber', (SELECT o.order_number FROM orders o WHERE o.id = s.order_id)) AS data
    FROM (SELECT * FROM tallaby_pay_sales WHERE ${TALLABY_PAY_WAITING.saleRefund}) s
    UNION ALL
    SELECT p.id::text, NULL::uuid, o.store_id, p.created_at,
      jsonb_build_object('amount', p.amount::text, 'orderNumber', o.order_number, 'paidTwice', true)
    FROM (SELECT * FROM payments WHERE ${TALLABY_PAY_WAITING.duplicateRefund}) p
    LEFT JOIN orders o ON o.id = p.order_id`,
  referral_payout: sql`
    SELECT id::text AS id, referrer_seller_id AS seller_id, NULL::uuid AS store_id, created_at AS since,
      jsonb_build_object('amount', amount::text, 'partner', (SELECT p.name FROM partners p WHERE p.id = referrer_seller_id)) AS data
    FROM referral_payouts WHERE status = 'requested'`,
  // Never the legal name or the number.
  identity_check: sql`
    SELECT id::text AS id, CASE WHEN source <> 'talent' THEN user_id END AS seller_id, NULL::uuid AS store_id, submitted_at AS since,
      jsonb_build_object('source', source, 'person', CASE source
        WHEN 'partners' THEN (SELECT p.name FROM partners p WHERE p.id = user_id)
        WHEN 'talent' THEN (SELECT f.display_name FROM freelancers f WHERE f.user_id = identity_checks.user_id)
      END) AS data
    FROM identity_checks WHERE status = 'submitted'`,
  // Only for admins with sales.manage.
  sales_case: sql`
    SELECT concat_ws(':', c.kind, c.subject_id, c.merchant_id) AS id, c.merchant_id AS seller_id, NULL::uuid AS store_id, c.since,
      jsonb_build_object('kind', c.kind, 'employee', (SELECT m.name FROM sales_members m WHERE m.id = c.member_id)) AS data
    FROM (${openCases()}) c`,
  // One row for all of them: what to do is the same.
  sales_cleanup: sql`
    SELECT 'sales_cleanup' AS id, NULL::uuid AS seller_id, NULL::uuid AS store_id, min(changed_at) AS since, '{}'::jsonb AS data
    FROM platform_switches WHERE enabled AND key IN (${list(Object.values(CLEANUP_FAILED_KEYS))}) HAVING count(*) > 0`,
  account_deletion: sql`
    SELECT id::text AS id, seller_id, NULL::uuid AS store_id, requested_at AS since,
      jsonb_build_object('purgeAfter', purge_after, 'email', email) AS data
    FROM seller_account_deletions WHERE status = 'pending'`,
  theme_request: sql`
    SELECT id::text AS id, seller_id, store_id, created_at AS since,
      jsonb_build_object('description', left(coalesce(description, reference_url), 160)) AS data
    FROM theme_requests WHERE status = 'new'`,
  theme_review: sql`
    SELECT id::text AS id, seller_id, store_id, written_at AS since,
      jsonb_build_object('theme', theme_key, 'rating', rating) AS data
    FROM theme_reviews WHERE status = 'pending'`,
  app_request: sql`
    SELECT id::text AS id, seller_id, store_id, created_at AS since, jsonb_build_object('app', app_key) AS data
    FROM store_app_requests WHERE status = 'requested'`,
  freelancer_service: sql`
    SELECT id::text AS id, NULL::uuid AS seller_id, NULL::uuid AS store_id, ${FREELANCER_SERVICE_SINCE} AS since,
      jsonb_build_object('freelancer', (SELECT f.display_name FROM freelancers f WHERE f.user_id = freelancer_id),
        'title', coalesce(pending_changes ->> 'title', title), 'edit', status = 'approved') AS data
    FROM freelancer_services WHERE ${FREELANCER_SERVICE_WAITING}`,
  freelancer_report: sql`
    SELECT r.id::text AS id, r.seller_id, NULL::uuid AS store_id, r.created_at AS since,
      jsonb_build_object('freelancer', (SELECT f.display_name FROM freelancers f WHERE f.user_id = r.freelancer_id)) AS data
    FROM freelancer_reports r WHERE r.status = 'open'`,
  talent_review: sql`
    SELECT id::text AS id, NULL::uuid AS seller_id, NULL::uuid AS store_id, review_requested_at AS since,
      jsonb_build_object('about', CASE WHEN proposal_id IS NOT NULL THEN 'proposal' ELSE 'job' END) AS data
    FROM talent_blocked_texts WHERE ${TALENT_REVIEW_WAITING}`,
  talent_chat_report: sql`
    SELECT id::text AS id, NULL::uuid AS seller_id, NULL::uuid AS store_id, created_at AS since, '{}'::jsonb AS data
    FROM talent_chat_reports WHERE resolved_at IS NULL`,
  talent_review_report: sql`
    SELECT id::text AS id, NULL::uuid AS seller_id, NULL::uuid AS store_id, reported_at AS since, '{}'::jsonb AS data
    FROM freelancer_ratings WHERE ${RATING_REPORT_WAITING}`,
  ad_request: sql`
    SELECT id::text AS id, seller_id, NULL::uuid AS store_id, created_at AS since, jsonb_build_object('amount', amount::text) AS data
    FROM ad_campaign_requests WHERE status = 'pending'`,
  // One row per seller, like the Fulfillment page.
  fulfillment: sql`
    SELECT seller_id::text AS id, seller_id, NULL::uuid AS store_id, min(requested_at) AS since,
      jsonb_build_object('services', count(*)) AS data
    FROM seller_fulfillment_services WHERE status IN (${list([...OPEN_FULFILLMENT_STATUSES])})
    GROUP BY seller_id`,
  // Nothing records when a domain or an integration broke: the last check or change is the honest time.
  domain: sql`
    SELECT id::text AS id, seller_id, store_id, coalesce(last_checked_at, updated_at) AS since, jsonb_build_object('domain', domain) AS data
    FROM seller_custom_domains WHERE status = 'failed'`,
  integration: sql`
    SELECT id::text AS id, seller_id, store_id, updated_at AS since, jsonb_build_object('provider', provider) AS data
    FROM store_integrations WHERE status = 'error'`,
  product: sql`
    SELECT p.id::text AS id, p.seller_id, p.store_id, p.created_at AS since,
      jsonb_build_object('title', (SELECT t.title FROM product_translations t WHERE t.product_id = p.id
        ORDER BY (t.locale = 'en') DESC, t.locale LIMIT 1)) AS data
    FROM products p WHERE p.status = 'pending'`,
  seller: sql`
    SELECT id::text AS id, id AS seller_id, NULL::uuid AS store_id, created_at AS since, '{}'::jsonb AS data
    FROM sellers WHERE status = 'pending'`,
};

/** Waiting rows of each type, in one statement: it fails as a whole, so the caller falls back to one type at a time. */
export async function countTodoForAdmin(types: readonly TodoType[], q: Queryable = db): Promise<Partial<Record<TodoType, number>>> {
  if (types.length === 0) return {};
  const columns = types.map((type) => sql`(SELECT count(*)::int FROM (${SOURCES[type]}) t) AS ${sql.identifier(type)}`);
  const [row] = await q.execute<Record<string, number>>(sql`SELECT ${sql.join(columns, sql`, `)}`);
  return Object.fromEntries(types.map((type) => [type, Number(row?.[type] ?? 0)]));
}

type Row = {
  id: string;
  seller_id: string | null;
  seller_name: string | null;
  store_id: string | null;
  store_name: string | null;
  subdomain: string | null;
  since: string | Date | null;
  data: Record<string, unknown> | null;
};

/** The oldest `limit` waiting rows of one type. */
export async function listTodoForAdmin(type: TodoType, limit: number, q: Queryable = db): Promise<TodoItem[]> {
  // LEFT JOINs: a row whose seller or store is gone still shows, as it still counts.
  const rows = await q.execute<Row>(sql`
    SELECT t.id, t.since, t.data, se.id AS seller_id, coalesce(nullif(se.display_name, ''), se.business_name) AS seller_name,
      st.id AS store_id, st.name AS store_name, st.subdomain
    FROM (${SOURCES[type]}) t
    LEFT JOIN stores st ON st.id = t.store_id
    LEFT JOIN sellers se ON se.id = coalesce(t.seller_id, st.seller_id)
    ORDER BY t.since ASC NULLS FIRST, t.id
    LIMIT ${limit}
  `);
  return rows.map((row) => ({
    type,
    id: row.id,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    storeId: row.store_id,
    storeName: row.store_name,
    subdomain: row.subdomain,
    since: row.since ? new Date(row.since).toISOString() : null,
    data: row.data ?? {},
  }));
}
