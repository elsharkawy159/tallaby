import { and, count, db, eq, gte, ne, sql, storeChatClaims } from "@workspace/db";
import type { ChatScope } from "../settings/settings.server";
import { cairoDayStart } from "./period.lib";

export const USAGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export type UsageDay = { day: string; replies: number };

/** AI replies this one store used on each of the last 30 Cairo days, the oldest first, with a zero for a quiet day. */
export async function readUsageDays(scope: ChatScope, now = new Date()): Promise<UsageDay[]> {
  const cairoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
  // Noon in UTC is the same date in Cairo, whatever the clocks do.
  const today = Date.parse(`${cairoDay.format(now)}T12:00:00Z`);
  const days = Array.from({ length: USAGE_DAYS }, (_, i) => new Date(today - (USAGE_DAYS - 1 - i) * DAY_MS));
  const day = sql<string>`to_char(${storeChatClaims.createdAt} AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD')`;
  const rows = await db
    .select({ day, replies: count() })
    .from(storeChatClaims)
    .where(and(eq(storeChatClaims.storeId, scope.storeId), eq(storeChatClaims.sellerId, scope.sellerId), ne(storeChatClaims.state, "returned"), gte(storeChatClaims.createdAt, cairoDayStart(days[0]!).toISOString())))
    .groupBy(sql`1`);
  const used = new Map(rows.map((row) => [row.day, row.replies]));
  return days.map((at) => at.toISOString().slice(0, 10)).map((key) => ({ day: key, replies: used.get(key) ?? 0 }));
}
