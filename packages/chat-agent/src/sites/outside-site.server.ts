import { createHash, randomBytes } from "node:crypto";
import { and, chatAccounts, chatSites, chatTrials, count, db, eq, inArray, isNotNull, isNull, sellerCustomDomains, sql } from "@workspace/db";
import { CHAT_PLANS, CHAT_TRIAL, type ChatPlanId } from "../accounts/chat-plans.lib";
import { planActive } from "../quota/allowances.lib";
import type { ChatScope } from "./chat-scope";
import { parseWebsite, type WebsiteError } from "./website.lib";

export type AddSiteResult = { ok: true; siteId: string; publicKey: string } | { ok: false; error: WebsiteError | "too_many" | "exists" | "not_found" };

const hashOf = (host: string) => createHash("sha256").update(host).digest("hex");

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The outside account, locked until the transaction ends. Undefined for a Tallaby seller's row. */
async function lockOutside(tx: Tx, accountId: string) {
  const [account] = await tx.select().from(chatAccounts).where(and(eq(chatAccounts.id, accountId), sql`${chatAccounts.userId} IS NOT NULL`)).for("no key update");
  return account;
}

const paying = (account: typeof chatAccounts.$inferSelect, now: Date) => planActive({ plan: account.plan as ChatPlanId | null, paidUntil: account.paidUntil ? new Date(account.paidUntil) : null }, now);

/** Adds a website to an outside account, up to its plan's number. The account comes from the session. */
export async function addOutsideSite(accountId: string, address: string, now = new Date()): Promise<AddSiteResult> {
  const website = parseWebsite(address);
  if (!website.ok) return website;
  const { url, host } = website;
  return db.transaction(async (tx) => {
    const account = await lockOutside(tx, accountId);
    if (!account) return { ok: false, error: "not_found" };
    const [onTallaby] = await tx.select({ id: sellerCustomDomains.id }).from(sellerCustomDomains).where(inArray(sellerCustomDomains.domain, [host, `www.${host}`])).limit(1);
    if (onTallaby) return { ok: false, error: "tallaby_store" };
    const [same] = await tx.select({ id: chatSites.id }).from(chatSites).where(and(eq(chatSites.accountId, accountId), eq(chatSites.host, host)));
    if (same) return { ok: false, error: "exists" };
    const [sites] = await tx.select({ value: count() }).from(chatSites).where(eq(chatSites.accountId, accountId));
    const allowed = paying(account, now) ? CHAT_PLANS[account.plan as ChatPlanId].sites : CHAT_TRIAL.sites;
    if ((sites?.value ?? 0) >= allowed) return { ok: false, error: "too_many" };
    const publicKey = randomBytes(16).toString("base64url");
    const [site] = await tx.insert(chatSites).values({ accountId, website: url, host, publicKey }).returning({ id: chatSites.id });
    return { ok: true, siteId: site!.id, publicKey };
  });
}

/** Removes a website with everything the chat knew and every chat on it. `onlyUnused`: a link typed wrong, so never one that has our code. The account's trial and the replies it used stay counted. */
export async function removeOutsideSite({ accountId, siteId }: ChatScope, onlyUnused = false): Promise<boolean> {
  const gone = await db.delete(chatSites).where(and(eq(chatSites.id, siteId), eq(chatSites.accountId, accountId), isNotNull(chatSites.website), onlyUnused ? isNull(chatSites.verifiedAt) : undefined)).returning({ id: chatSites.id });
  return gone.length > 0;
}

/**
 * Our code, with this site's key, was found on the website. That proves who owns
 * it, so the trial is now this website's too. A website whose trial another
 * account used doesn't get a second one: this trial ends, and a plan opens the chat.
 */
export async function verifyOutsideSite({ accountId, siteId }: ChatScope, now = new Date()): Promise<"verified" | "trial_used" | "not_found"> {
  return db.transaction(async (tx) => {
    const account = await lockOutside(tx, accountId);
    const [site] = await tx.select({ host: chatSites.host, verifiedAt: chatSites.verifiedAt }).from(chatSites).where(and(eq(chatSites.id, siteId), eq(chatSites.accountId, accountId)));
    if (!account || !site?.host) return "not_found";
    if (site.verifiedAt) return "verified";
    const at = now.toISOString();
    const hostHash = hashOf(site.host);
    await tx.insert(chatTrials).values({ hostHash, accountId, createdAt: at }).onConflictDoNothing();
    const [trial] = await tx.select({ accountId: chatTrials.accountId }).from(chatTrials).where(eq(chatTrials.hostHash, hostHash));
    if (trial?.accountId !== accountId && !paying(account, now)) {
      await tx
        .update(chatAccounts)
        .set({ trialStartedAt: account.trialStartedAt ?? at, trialEndsAt: sql`least(${chatAccounts.trialEndsAt}, ${at}::timestamptz)` })
        .where(eq(chatAccounts.id, accountId));
      return "trial_used";
    }
    await tx.update(chatSites).set({ verifiedAt: at }).where(and(eq(chatSites.id, siteId), eq(chatSites.accountId, accountId)));
    return "verified";
  });
}
