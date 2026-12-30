import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { affiliateSessions, affiliateSignInCodes, and, db, desc, eq, gt, isNull, lt, sellerCustomDomains, sql, storeAffiliates, stores } from "@workspace/db";
import { storeUrl } from "../storefront";
import { type AffiliateActivity, type AffiliateStats, loadAffiliateActivity, loadAffiliateStats } from "./store-affiliates.server";
import { AFFILIATE_CODE_MINUTES, affiliateLink, type CommissionType } from "./store-affiliates.lib";

/**
 * affiliate.tallaby.com (0237, ROADMAP.md F-199). An affiliate has no Tallaby account: they sign in
 * with a code sent to the email a seller typed, and see that email's rows in every store. The email
 * comes only from the session. Nothing here returns a customer, an order number or another affiliate.
 */

export const AFFILIATE_CODE_TRIES = 5;
export const AFFILIATE_CODES_PER_HOUR = 5;
export const AFFILIATE_SESSION_DAYS = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const hashCode = (secret: string, id: string, code: string) => createHmac("sha256", secret).update(`affiliate-sign-in:${id}:${code}`).digest("hex");

function sameHash(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** An affiliate of at least one store that still exists. */
const knownEmail = (email: string) =>
  db
    .select({ id: storeAffiliates.id })
    .from(storeAffiliates)
    .innerJoin(stores, eq(stores.id, storeAffiliates.storeId))
    .where(and(eq(storeAffiliates.email, email), isNull(stores.deletedAt)))
    .limit(1);

/** A new code to email, or null: nobody's email, or too many codes this hour. The page says the same either way. */
export async function createAffiliateSignInCode(email: string, secret: string): Promise<{ id: string; code: string } | null> {
  if ((await knownEmail(email)).length === 0) return null;
  const id = crypto.randomUUID();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const saved = await db.transaction(async (tx) => {
    // One at a time per email, so the hourly count holds.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`affiliate-sign-in:${email}`}))`);
    const [recent] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(affiliateSignInCodes)
      .where(and(eq(affiliateSignInCodes.email, email), sql`${affiliateSignInCodes.createdAt} > now() - interval '1 hour'`));
    if ((recent?.n ?? 0) >= AFFILIATE_CODES_PER_HOUR) return false;
    await tx.insert(affiliateSignInCodes).values({ id, email, codeHash: hashCode(secret, id, code), expiresAt: sql`now() + make_interval(mins => ${AFFILIATE_CODE_MINUTES})` as unknown as string });
    return true;
  });
  if (!saved) return null;
  // Old rows go as new ones come: no cron for a table this small.
  await db.delete(affiliateSignInCodes).where(lt(affiliateSignInCodes.expiresAt, sql`now() - interval '1 day'`));
  await db.delete(affiliateSessions).where(lt(affiliateSessions.expiresAt, sql`now()`));
  return { id, code };
}

/** Checks the newest code of this email and opens a session. Returns the cookie's token once; only its hash is stored. */
export async function signInAffiliate(email: string, code: string, secret: string): Promise<{ token: string } | "wrongCode" | "noCode"> {
  const [row] = await db
    .select({ id: affiliateSignInCodes.id })
    .from(affiliateSignInCodes)
    .where(eq(affiliateSignInCodes.email, email))
    .orderBy(desc(affiliateSignInCodes.createdAt))
    .limit(1);
  if (!row) return "noCode";
  // Each try is counted before it is compared, so tries sent together can't pass the limit.
  const [tried] = await db
    .update(affiliateSignInCodes)
    .set({ attempts: sql`${affiliateSignInCodes.attempts} + 1` })
    .where(and(eq(affiliateSignInCodes.id, row.id), isNull(affiliateSignInCodes.usedAt), gt(affiliateSignInCodes.expiresAt, sql`now()`), lt(affiliateSignInCodes.attempts, AFFILIATE_CODE_TRIES)))
    .returning({ codeHash: affiliateSignInCodes.codeHash });
  if (!tried) return "noCode";
  if (!sameHash(tried.codeHash, hashCode(secret, row.id, code))) return "wrongCode";
  const token = randomBytes(32).toString("base64url");
  return db.transaction(async (tx) => {
    // A code opens one session, even when it is sent twice at once.
    const claimed = await tx.update(affiliateSignInCodes).set({ usedAt: sql`now()` }).where(and(eq(affiliateSignInCodes.id, row.id), isNull(affiliateSignInCodes.usedAt))).returning({ id: affiliateSignInCodes.id });
    if (claimed.length === 0) return "noCode" as const;
    await tx.insert(affiliateSessions).values({ tokenHash: hashToken(token), email, expiresAt: sql`now() + make_interval(days => ${AFFILIATE_SESSION_DAYS})` as unknown as string });
    return { token };
  });
}

/** The signed-in email, or null. */
export async function affiliateSessionEmail(token: string | null | undefined): Promise<string | null> {
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({ email: affiliateSessions.email })
    .from(affiliateSessions)
    .where(and(eq(affiliateSessions.tokenHash, hashToken(token)), gt(affiliateSessions.expiresAt, sql`now()`)))
    .limit(1);
  return row?.email ?? null;
}

export async function endAffiliateSession(token: string): Promise<void> {
  await db.delete(affiliateSessions).where(eq(affiliateSessions.tokenHash, hashToken(token)));
}

export type PortalStore = AffiliateStats & {
  id: string;
  storeName: string;
  link: string;
  commissionType: CommissionType;
  commissionValue: number;
  currency: string;
  cookieDays: number;
  active: boolean;
  /** No customer, and no order number. */
  recentOrders: Omit<AffiliateActivity["orders"][number], "id" | "number">[];
  payouts: Omit<AffiliateActivity["payouts"][number], "id">[];
};

/** Every store this email is an affiliate of. */
export async function loadAffiliatePortal(email: string): Promise<PortalStore[]> {
  const rows = await db
    .select({
      id: storeAffiliates.id,
      storeName: stores.name,
      subdomain: stores.subdomain,
      customDomain: sellerCustomDomains.domain,
      code: storeAffiliates.code,
      commissionType: storeAffiliates.commissionType,
      commissionValue: storeAffiliates.commissionValue,
      currency: storeAffiliates.currency,
      cookieDays: storeAffiliates.cookieDays,
      status: storeAffiliates.status,
    })
    .from(storeAffiliates)
    .innerJoin(stores, eq(stores.id, storeAffiliates.storeId))
    .leftJoin(sellerCustomDomains, and(eq(sellerCustomDomains.storeId, stores.id), eq(sellerCustomDomains.status, "active")))
    .where(and(eq(storeAffiliates.email, email), isNull(stores.deletedAt)))
    .orderBy(storeAffiliates.status, desc(storeAffiliates.createdAt))
    .limit(50);
  const ids = rows.map((row) => row.id);
  const [stats, activity] = await Promise.all([loadAffiliateStats(ids), loadAffiliateActivity(ids)]);
  return rows.map((row) => {
    const { orders, payouts } = activity.get(row.id)!;
    return {
      id: row.id,
      storeName: row.storeName,
      link: affiliateLink(storeUrl(row.subdomain, row.customDomain), row.code),
      commissionType: row.commissionType,
      commissionValue: Number(row.commissionValue),
      currency: row.currency,
      cookieDays: row.cookieDays,
      active: row.status === "active",
      ...stats.get(row.id)!,
      recentOrders: orders.map(({ createdAt, state, piastres, currency }) => ({ createdAt, state, piastres, currency })),
      payouts: payouts.map(({ createdAt, piastres, currency }) => ({ createdAt, piastres, currency })),
    };
  });
}
