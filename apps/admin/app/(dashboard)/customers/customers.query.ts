import { users } from "@workspace/db";
import { eq, sql, type SQL } from "drizzle-orm";
import type { CustomerAccount } from "./customers.lib";

/** The account part of the WHERE clause; undefined = everyone. */
export function customerAccountCondition(account: CustomerAccount = "registered"): SQL | undefined {
  return account === "all" ? undefined : eq(users.isGuest, account === "guest");
}

/**
 * One row per account kind from `customers c` left joined to `spend s`
 * (getCustomerListStats), so a tab's number matches the list under it.
 */
export function customerCountsSql(bounds: { highValue: number; newSince: string }): SQL {
  return sql`
    select c.is_guest,
      count(*)::int as "total",
      (count(*) filter (where c.created_at >= (date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo')))::int as "newToday",
      (count(*) filter (where c.created_at >= (date_trunc('month', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo')))::int as "newThisMonth",
      (count(*) filter (where c.created_at >= ${bounds.newSince}))::int as "newRecent",
      (count(*) filter (where coalesce(c.is_verified, false) = false))::int as "unverified",
      (count(*) filter (where c.is_suspended = true))::int as "suspended",
      (count(*) filter (where s.spent > ${bounds.highValue}))::int as "highValue"
    from customers c
    left join spend s on s.user_id = c.id
    group by c.is_guest`;
}
