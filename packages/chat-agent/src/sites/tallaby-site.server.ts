import { and, chatAccounts, chatSites, db, eq, isNull, stores } from "@workspace/db";
import type { ChatScope } from "./chat-scope";

type Client = Pick<typeof db, "select" | "insert">;

/**
 * The account and site rows of a store on Tallaby, made the first time something
 * is saved for its chat. False when the store isn't this seller's, or its site
 * belongs to another account: nothing may be written then.
 */
export async function ensureTallabySite(client: Client, { accountId, siteId }: ChatScope): Promise<boolean> {
  const [store] = await client.select({ id: stores.id }).from(stores).where(and(eq(stores.id, siteId), eq(stores.sellerId, accountId))).limit(1);
  if (!store) return false;
  await client.insert(chatAccounts).values({ id: accountId, sellerId: accountId }).onConflictDoNothing();
  await client.insert(chatSites).values({ id: siteId, accountId, storeId: siteId }).onConflictDoNothing();
  const [site] = await client.select({ id: chatSites.id }).from(chatSites).where(and(eq(chatSites.id, siteId), eq(chatSites.accountId, accountId))).limit(1);
  return Boolean(site);
}

/** Whether something may be saved for this site: another website of this account, or this seller's own store. */
export async function ensureSite(client: Client, scope: ChatScope): Promise<boolean> {
  const [outside] = await client.select({ id: chatSites.id }).from(chatSites).where(and(eq(chatSites.id, scope.siteId), eq(chatSites.accountId, scope.accountId), isNull(chatSites.storeId))).limit(1);
  return outside ? true : ensureTallabySite(client, scope);
}
