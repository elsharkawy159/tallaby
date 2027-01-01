/** Whether a merchant is an employee's own shop (ROADMAP.md F-202d). Server-only. */
import { sql } from "@workspace/db";
import { normalizeTallabyPayPhone } from "../tallaby-pay/payouts.lib";
import type { Queryable } from "./access.server";
import type { Merchant } from "./origin.server";

type Text = string | null | undefined;
const present = (values: Text[]) => values.filter((value): value is string => Boolean(value?.trim()));
export const asEmails = (...values: Text[]) => present(values).map((email) => email.trim().toLowerCase());
export const asPhones = (...values: Text[]) => present(values).map(normalizeTallabyPayPhone).filter(Boolean);

/** An employee's own second account: the same login, email or phone. It credits them nothing. */
export async function isOwnShop(q: Queryable, member: { userId: string | null; email: string; phone: string | null }, merchant: Merchant): Promise<boolean> {
  if (member.userId === merchant.id) return true;
  const [login] = member.userId
    ? await q.execute<{ email: string | null; login_email: string | null; phone: string | null; shop_phone: string | null }>(sql`
        SELECT u.email, (SELECT au.email FROM auth.users au WHERE au.id = u.id) AS login_email,
               u.phone, (SELECT s.support_phone FROM sellers s WHERE s.id = u.id) AS shop_phone
          FROM users u WHERE u.id = ${member.userId}`)
    : [];
  const emails = asEmails(member.email, login?.email, login?.login_email);
  const phones = asPhones(member.phone, login?.phone, login?.shop_phone);
  return merchant.emails.some((email) => emails.includes(email)) || merchant.phones.some((phone) => phones.includes(phone));
}
