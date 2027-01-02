/**
 * Admin › Partners: what a partner's link brought (ROADMAP.md F-215). Read-only.
 * Visits are the numbers the partner sees too (`partner_link_clicks`, 0254): one
 * per visitor and day, with nothing about the visitor.
 */
import { db, sql } from "@workspace/db";
import { cairoToday } from "../products/preorder.lib";
import type { Queryable } from "./guard.server";

export const TRAFFIC_DAYS = 30;

export type AdminPartnerTraffic = {
  /** The last `TRAFFIC_DAYS` Cairo days, oldest first. */
  days: { day: string; visits: number; signUps: number }[];
  /** In those days, most visits first. "" is the link without a name. */
  sources: { source: string; visits: number }[];
  visits: number;
  signUps: number;
  visitsAllTime: number;
  /** Cairo day, or null: nobody opened the link yet. */
  lastVisit: string | null;
};

export async function getPartnerTrafficForAdmin(partnerId: string, q: Queryable = db): Promise<AdminPartnerTraffic> {
  const today = cairoToday();
  const first = sql`${today}::date - ${TRAFFIC_DAYS - 1}::int`;
  const [days, sources, [all]] = await Promise.all([
    q.execute<{ day: string; visits: number; sign_ups: number }>(sql`
      SELECT d.day::date::text AS day, coalesce(v.visits, 0)::int AS visits, coalesce(s.sign_ups, 0)::int AS sign_ups
      FROM generate_series(${first}, ${today}::date, interval '1 day') AS d(day)
      LEFT JOIN (
        SELECT day, sum(clicks) AS visits FROM partner_link_clicks WHERE partner_id = ${partnerId} AND day >= ${first} GROUP BY day
      ) v ON v.day = d.day::date
      LEFT JOIN (
        SELECT (coalesce(r.referred_at, r.created_at) AT TIME ZONE 'Africa/Cairo')::date AS day, count(*) AS sign_ups
        FROM sellers r WHERE r.referred_by_seller_id = ${partnerId} GROUP BY 1
      ) s ON s.day = d.day::date
      ORDER BY d.day
    `),
    q.execute<{ source: string; visits: number }>(sql`
      SELECT source, sum(clicks)::int AS visits FROM partner_link_clicks
      WHERE partner_id = ${partnerId} AND day >= ${first} GROUP BY source ORDER BY visits DESC, source
    `),
    q.execute<{ visits: number; last_visit: string | null }>(sql`
      SELECT coalesce(sum(clicks), 0)::int AS visits, max(day)::text AS last_visit FROM partner_link_clicks WHERE partner_id = ${partnerId}
    `),
  ]);
  const list = [...days].map((row) => ({ day: row.day, visits: Number(row.visits), signUps: Number(row.sign_ups) }));
  return {
    days: list,
    sources: [...sources].map((row) => ({ source: row.source, visits: Number(row.visits) })),
    visits: list.reduce((sum, row) => sum + row.visits, 0),
    signUps: list.reduce((sum, row) => sum + row.signUps, 0),
    visitsAllTime: Number(all?.visits ?? 0),
    lastVisit: all?.last_visit ?? null,
  };
}
