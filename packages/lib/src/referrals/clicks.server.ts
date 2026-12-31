/**
 * Visits from the links of partners and sales employees (ROADMAP.md F-202d, 0254).
 * Server-only. Two tables, so a partner's numbers and an employee's never mix.
 *
 * What is saved is a number per link, source name and Cairo day. Nothing about a visitor
 * reaches this file: the caller keeps who visited today, hashed, outside the database.
 */
import { and, db, desc, eq, partnerLinkClicks, partners, salesLinkClicks, salesMembers, sql } from "@workspace/db";
import { cairoToday } from "../products/preorder.lib";
import { SALES_CODE_RE } from "../sales/code.lib";
import { employedOn } from "../sales/employment.server";
import { cleanLinkSource, normalizeReferralCode } from "./referrals.lib";

/**
 * Names a link's owner can have in 90 days; every later one counts as `OTHER_SOURCE`. Names come
 * from the address, so somebody with many addresses can still fill them, until those days pass.
 */
const LINK_SOURCES_MAX = 50;
const LINK_SOURCES_DAYS = 90;
export const OTHER_SOURCE = "other";

type Queryable = Pick<typeof db, "select">;
type LinkOwner = { kind: "partner" | "employee"; id: string };

/** Whose link has this code today: a partner whose account isn't closed, or somebody who works here. */
async function linkOwner(raw: unknown): Promise<(LinkOwner & { code: string }) | null> {
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (normalizeReferralCode(code)) {
    const [partner] = await db.select({ id: partners.id }).from(partners).where(and(eq(partners.referralCode, code), sql`${partners.status} <> 'closed'`));
    return partner ? { kind: "partner", id: partner.id, code } : null;
  }
  if (!SALES_CODE_RE.test(code)) return null;
  const [member] = await db.select({ id: salesMembers.id }).from(salesMembers).where(and(eq(salesMembers.referralCode, code), employedOn(cairoToday())));
  return member ? { kind: "employee", id: member.id, code } : null;
}

/** Whether a partner or an employee has this code, never who: for their links and the code field of a sign-up. */
export const isLinkCode = async (code: unknown): Promise<boolean> => (await linkOwner(code)) !== null;
/** Whether the employee with this code works here today. Null: no employee has it. */
export async function employeeOfCode(q: Queryable, code: string): Promise<{ worksToday: boolean } | null> {
  const [member] = await q.select({ worksToday: employedOn(cairoToday()) }).from(salesMembers).where(eq(salesMembers.referralCode, code));
  return member ?? null;
}

/**
 * Counts one visit. `first` says whether this visitor is new for the given key (the code and the
 * day); it is asked only about a code that exists.
 */
export async function recordLinkVisit(input: { code: unknown; source: unknown; first: (key: string) => Promise<boolean> }): Promise<void> {
  const owner = await linkOwner(input.code);
  if (!owner) return;
  const day = cairoToday();
  if (!(await input.first(`${owner.code}:${day}`))) return;
  await countVisit(owner, day, cleanLinkSource(input.source) ?? "");
}

const tableOf = (kind: LinkOwner["kind"]) =>
  kind === "partner" ? { table: partnerLinkClicks, owner: partnerLinkClicks.partnerId, column: sql`partner_id` } : { table: salesLinkClicks, owner: salesLinkClicks.memberId, column: sql`member_id` };

async function countVisit({ kind, id }: LinkOwner, day: string, source: string): Promise<void> {
  const { table, column } = tableOf(kind);
  const since = sql`${day}::date - ${LINK_SOURCES_DAYS}::int`;
  await db.transaction(async (tx) => {
    // One at a time for each owner, so two new names at once can't both be the 50th.
    if (source) {
      await tx.execute(sql`SET LOCAL lock_timeout = '2s'`);
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('link-clicks:' || ${id}, 0))`);
    }
    await tx.execute(sql`
      INSERT INTO ${table} AS saved (${column}, day, source, clicks)
      SELECT ${id}::uuid, ${day}::date,
             CASE WHEN ${source} IN ('', ${OTHER_SOURCE})
                    OR EXISTS (SELECT 1 FROM ${table} c WHERE c.${column} = ${id} AND c.day > ${since} AND c.source = ${source})
                    OR (SELECT count(DISTINCT c.source) FROM ${table} c WHERE c.${column} = ${id} AND c.day > ${since} AND c.source NOT IN ('', ${OTHER_SOURCE})) < ${LINK_SOURCES_MAX}
                  THEN ${source} ELSE ${OTHER_SOURCE} END,
             1
      ON CONFLICT (${column}, source, day) DO UPDATE SET clicks = saved.clicks + 1`);
  });
}

/** `source` is "" for links without a name. The most visits first. */
export type LinkClicks = { total: number; bySource: { source: string; clicks: number }[] };
/** Cairo days (YYYY-MM-DD), both included. */
export type DayRange = { from: string; to: string };

async function clicksOf(kind: LinkOwner["kind"], id: string, { from, to }: DayRange): Promise<LinkClicks> {
  const { table, owner } = tableOf(kind);
  const clicks = sql<number>`sum(${table.clicks})::int`;
  const bySource = await db
    .select({ source: table.source, clicks })
    .from(table)
    .where(and(eq(owner, id), sql`${table.day} BETWEEN ${from}::date AND ${to}::date`))
    .groupBy(table.source)
    .orderBy(desc(clicks), table.source);
  return { total: bySource.reduce((sum, row) => sum + row.clicks, 0), bySource };
}

/** Visits a partner's link brought. The partner id comes from the session. */
export const getLinkClicks = (partnerId: string, range: DayRange) => clicksOf("partner", partnerId, range);
/** Visits an employee's link brought. */
export const getSalesLinkClicks = (memberId: string, range: DayRange) => clicksOf("employee", memberId, range);
