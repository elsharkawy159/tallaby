import { and, asc, chatAccounts, chatProducts, chatSiteReads, chatSites, db, eq, isNotNull } from "@workspace/db";
import type { StopReason } from "@workspace/store-reader";
import type { ChatScope } from "./chat-scope";

/** A signed-in person's own outside websites. Every page and action about one starts here: the person comes from the session, and another's website is the same as none. */
export type OwnSite = { scope: ChatScope; host: string; website: string; publicKey: string; verified: boolean; /** The chat has something to answer from. */ ready: boolean };

const select = () =>
  db
    .select({ siteId: chatSites.id, accountId: chatSites.accountId, host: chatSites.host, website: chatSites.website, publicKey: chatSites.publicKey, verifiedAt: chatSites.verifiedAt, liveRun: chatSiteReads.liveRun })
    .from(chatSites)
    .innerJoin(chatAccounts, eq(chatAccounts.id, chatSites.accountId))
    .leftJoin(chatSiteReads, eq(chatSiteReads.siteId, chatSites.id));

const toSite = ({ siteId, accountId, host, website, publicKey, verifiedAt, liveRun }: Awaited<ReturnType<typeof select>>[number]): OwnSite => ({
  scope: { accountId, siteId },
  host: host!,
  website: website!,
  publicKey: publicKey!,
  verified: verifiedAt !== null,
  ready: liveRun !== null,
});

export async function listOwnSites(userId: string): Promise<OwnSite[]> {
  return (await select().where(and(eq(chatAccounts.userId, userId), isNotNull(chatSites.website))).orderBy(asc(chatSites.createdAt))).map(toSite);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function openOwnSite(userId: string, siteId: string): Promise<OwnSite | null> {
  if (!UUID.test(siteId)) return null;
  const [row] = await select().where(and(eq(chatAccounts.userId, userId), eq(chatSites.id, siteId), isNotNull(chatSites.website)));
  return row ? toSite(row) : null;
}

export type SiteProgress = {
  state: "none" | "reading" | "done" | "stopped";
  products: number;
  pages: number;
  reason: StopReason | "too_few" | null;
  fromFile: boolean;
  /** When what the chat answers from was read. */
  liveAt: string | null;
  /** A few of what the chat answers from now. */
  samples: { title: string; image: string | null; price: number | null; currency: string | null }[];
};

const SAMPLES = 6;

export async function readSiteProgress({ accountId, siteId }: ChatScope): Promise<SiteProgress> {
  const [read] = await db.select().from(chatSiteReads).where(and(eq(chatSiteReads.siteId, siteId), eq(chatSiteReads.accountId, accountId)));
  if (!read) return { state: "none", products: 0, pages: 0, reason: null, fromFile: false, liveAt: null, samples: [] };
  const rows = read.liveRun
    ? await db
        .select({ title: chatProducts.title, image: chatProducts.image, price: chatProducts.price, currency: chatProducts.currency })
        .from(chatProducts)
        .where(and(eq(chatProducts.siteId, siteId), eq(chatProducts.accountId, accountId), eq(chatProducts.run, read.liveRun)))
        .orderBy(asc(chatProducts.url))
        .limit(SAMPLES)
    : [];
  return {
    state: read.state === "done" || read.state === "stopped" ? read.state : "reading",
    products: read.products,
    pages: read.pages,
    reason: read.reason as SiteProgress["reason"],
    fromFile: read.fromFile,
    liveAt: read.liveAt && new Date(read.liveAt).toISOString(),
    samples: rows.map((row) => ({ ...row, image: row.image?.startsWith("https://") ? row.image : null, price: row.price === null || !row.currency ? null : Number(row.price) })),
  };
}
