import { and, chatSites, db, eq } from "@workspace/db";
import type { ReadDeps } from "@workspace/store-reader";
import type { ChatScope } from "./chat-scope";
import { verifyOutsideSite } from "./outside-site.server";
import { siteReader } from "./site-reader.server";

export type InstallCheck = "verified" | "trial_used" | "not_found" | "unreachable";

const MAX_BYTES = 3 * 1024 * 1024;

/** Looks for our line of code on the website's first page. Finding it proves who owns the website. */
export async function checkInstall(scope: ChatScope, { get }: Pick<ReadDeps, "get"> = siteReader): Promise<InstallCheck> {
  const [site] = await db.select({ website: chatSites.website, key: chatSites.publicKey, verifiedAt: chatSites.verifiedAt }).from(chatSites).where(and(eq(chatSites.id, scope.siteId), eq(chatSites.accountId, scope.accountId)));
  if (!site?.website || !site.key) return "not_found";
  if (site.verifiedAt) return "verified";
  let body: string;
  try {
    const page = await get(site.website, { maxBytes: MAX_BYTES });
    if (page.status !== 200) return "unreachable";
    body = page.body;
  } catch {
    return "unreachable";
  }
  // Only inside our own tag: the key alone could be in a comment a stranger wrote on the page.
  const tags = body.match(/<script\b[^>]*>/gi) ?? [];
  if (!tags.some((tag) => tag.includes("/widget.js") && tag.includes(site.key!))) return "not_found";
  return verifyOutsideSite(scope);
}
