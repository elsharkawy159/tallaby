import { randomUUID } from "node:crypto";
import { and, chatProducts, chatSiteReads, chatSites, chatTexts, count, db, eq, inArray, isNull, ne, sql } from "@workspace/db";
import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";
import { readSlice, startPosition, type FoundPage, type FoundProduct, type ReadDeps, type ReadPosition, type SliceResult } from "@workspace/store-reader";
import { readChatAccount, startTrial } from "../accounts/chat-account.server";
import { CHAT_PLANS, CHAT_TRIAL, GRACE_DAYS } from "../accounts/chat-plans.lib";
import { planActive } from "../quota/allowances.lib";
import type { ChatScope } from "./chat-scope";
import { siteReader } from "./site-reader.server";
import { textPieces } from "./text-pieces.lib";

/**
 * Reading outside websites (F-206f). A reading is one row, worked in short slices
 * by whoever holds its lease; each slice saves what it found with its position,
 * so a restart loses a slice at most. Each reading writes its own rows: the first
 * is used while it goes on, a later one only once it ended well.
 */

const SLICE_MS = 20_000;
/** A slice, its last pages with their retries, and the save. After this, another worker may go on. */
const LEASE_SECONDS = 180;
/** One run of the job; the next one goes on. */
export const JOB_MS = 4 * 60_000;
const SAVE_AT_ONCE = 200;
/** Longer than the slowest honest reading. */
const GIVE_UP_HOURS = 24;

export type JobDeps = { reader?: ReadDeps; sliceMs?: number; /** After a reading ended, well or not. */ onEnded?: (scope: ChatScope) => Promise<unknown> };

/** Starts reading a website again, or for the first time. False when a reading is already going on. */
export async function startReading({ accountId, siteId }: ChatScope): Promise<boolean> {
  const fresh = { state: "waiting", run: sql`gen_random_uuid()`, position: null, products: 0, pages: 0, reason: null, lease: null, leaseUntil: null, nextAt: null, startedAt: sql`now()`, endedAt: null };
  const rows = await db.transaction(async (tx) => {
    const [site] = await tx.select({ id: chatSites.id }).from(chatSites).where(and(eq(chatSites.id, siteId), eq(chatSites.accountId, accountId), sql`${chatSites.website} IS NOT NULL`));
    if (!site) return [];
    return tx
      .insert(chatSiteReads)
      .values({ siteId, accountId })
      .onConflictDoUpdate({ target: chatSiteReads.siteId, set: fresh, setWhere: and(eq(chatSiteReads.accountId, accountId), inArray(chatSiteReads.state, ["done", "stopped"])) })
      .returning({ siteId: chatSiteReads.siteId });
  });
  return rows.length > 0;
}

/** Starts today's reading of websites that have our code and whose chat is open, so prices and products stay fresh. Not over a seller's own file. */
export async function startDailyReadings(limit = 50): Promise<number> {
  const rows = await db.execute(sql`
    UPDATE public.chat_site_reads r
    SET state = 'waiting', run = gen_random_uuid(), position = NULL, products = 0, pages = 0, reason = NULL, lease = NULL, lease_until = NULL, next_at = NULL, started_at = now(), ended_at = NULL
    WHERE r.state IN ('done', 'stopped') AND r.site_id IN (
      SELECT d.site_id FROM public.chat_site_reads d
      JOIN public.chat_sites s ON s.id = d.site_id
      JOIN public.chat_accounts a ON a.id = d.account_id
      WHERE d.state IN ('done', 'stopped') AND d.ended_at < now() - interval '24 hours' AND NOT d.from_file AND s.verified_at IS NOT NULL
        AND CASE WHEN a.plan IS NULL THEN a.trial_ends_at ELSE a.paid_until + make_interval(days => ${GRACE_DAYS}) END > now()
      ORDER BY d.ended_at LIMIT ${limit}
    ) RETURNING r.site_id`);
  return rows.length;
}

type Claimed = { site_id: string; account_id: string; run: string; live_run: string | null; position: ReadPosition | null; website: string; lease: string };

/** The reading that waited longest and that nobody works on, or only `siteId`'s. Never two of the same website, whoever added it. */
async function claimReading(siteId?: string): Promise<Claimed | null> {
  const lease = randomUUID();
  return db.transaction(async (tx) => {
    // One claim at a time, so two workers can't both see a website as free.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('chat_site_reads', 0))`);
    await tx.execute(sql`
      UPDATE public.chat_site_reads SET state = 'stopped', reason = 'unreachable', position = NULL, lease = NULL, lease_until = NULL, ended_at = now()
      WHERE state IN ('waiting', 'reading') AND started_at < now() - make_interval(hours => ${GIVE_UP_HOURS}) AND (lease_until IS NULL OR lease_until < now())`);
    const [row] = await tx.execute<Claimed>(sql`
      UPDATE public.chat_site_reads r
      SET state = 'reading', lease = ${lease}, lease_until = now() + make_interval(secs => ${LEASE_SECONDS})
      FROM public.chat_sites s
      WHERE s.id = r.site_id AND r.site_id = (
        SELECT w.site_id FROM public.chat_site_reads w JOIN public.chat_sites ws ON ws.id = w.site_id
        WHERE w.state IN ('waiting', 'reading') AND (w.lease_until IS NULL OR w.lease_until < now()) AND (w.next_at IS NULL OR w.next_at <= now())
          ${siteId ? sql`AND w.site_id = ${siteId}` : sql``}
          AND NOT EXISTS (
            SELECT 1 FROM public.chat_site_reads o JOIN public.chat_sites os ON os.id = o.site_id
            WHERE os.host = ws.host AND o.site_id <> w.site_id AND o.lease_until >= now()
          )
        ORDER BY w.started_at LIMIT 1
      )
      RETURNING r.site_id, r.account_id, r.run, r.live_run, r.position, s.website, r.lease`);
    return row ?? null;
  });
}

export async function productLimit(scope: ChatScope): Promise<number> {
  const now = new Date();
  const account = await readChatAccount(scope, now);
  return account.kind === "outside" && account.plan && planActive(account, now) ? CHAT_PLANS[account.plan].products : CHAT_TRIAL.products;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Run = ChatScope & { run: string };

/** Without what Postgres refuses: a zero character, and half of a two-part one. */
export const clean = (text: string) => text.replace(/\0|\p{Surrogate}/gu, "");

export async function saveProducts(tx: Tx, { accountId, siteId, run }: Run, found: FoundProduct[]) {
  const rows = [...new Map(found.map((product) => [product.url, product])).values()].map((product) => ({
    accountId,
    siteId,
    run,
    url: product.url,
    title: clean(product.title),
    currency: product.currency,
    available: product.available,
    options: product.options.map(({ name, values }) => ({ name: clean(name), values: values.map(clean) })),
    image: product.image,
    summary: clean(product.summary),
    price: product.price?.toFixed(3) ?? null,
    priceFrom: product.priceFrom,
    listPrice: product.listPrice?.toFixed(3) ?? null,
    searchText: normalizeDocsSearch(clean([product.title, ...product.options.flatMap(({ values }) => values), product.summary].join(" "))),
  }));
  for (let i = 0; i < rows.length; i += SAVE_AT_ONCE) await tx.insert(chatProducts).values(rows.slice(i, i + SAVE_AT_ONCE)).onConflictDoNothing();
}

async function savePages(tx: Tx, { accountId, siteId, run }: Run, pages: FoundPage[]) {
  const rows = pages.flatMap(({ url, title, text }) => textPieces(clean(text)).map((body, piece) => ({ accountId, siteId, run, url, title: clean(title), piece, body, searchText: normalizeDocsSearch(clean(`${title} ${body}`)) })));
  for (let i = 0; i < rows.length; i += SAVE_AT_ONCE) await tx.insert(chatTexts).values(rows.slice(i, i + SAVE_AT_ONCE)).onConflictDoNothing();
}

const ofRun = (table: typeof chatProducts | typeof chatTexts, { accountId, siteId, run }: Run) => and(eq(table.siteId, siteId), eq(table.accountId, accountId), eq(table.run, run));

/** Removes every reading's rows but `keep`'s. The seller's documents stay. */
export async function dropOthers(tx: Tx, { accountId, siteId }: ChatScope, keep: string) {
  for (const table of [chatProducts, chatTexts]) await tx.delete(table).where(and(eq(table.siteId, siteId), eq(table.accountId, accountId), ne(table.run, keep), table === chatTexts ? isNull(chatTexts.documentId) : undefined));
}

/** `run` takes the place of the products shown until now, which keep their ids (the cards of earlier chats still find them) and stay hidden if they were. */
export async function replaceProducts(tx: Tx, { accountId, siteId, run }: Run, from: string) {
  await tx.execute(sql`
    UPDATE public.chat_products n SET hidden = true FROM public.chat_products o
    WHERE n.site_id = ${siteId} AND n.run = ${run} AND o.site_id = n.site_id AND o.run = ${from} AND o.url = n.url AND o.hidden`);
  await tx.execute(sql`
    WITH gone AS (DELETE FROM public.chat_products WHERE site_id = ${siteId} AND account_id = ${accountId} AND run = ${from} RETURNING url, id)
    UPDATE public.chat_products n SET id = gone.id FROM gone WHERE n.site_id = ${siteId} AND n.run = ${run} AND n.url = gone.url`);
}

/** Saves a slice. False when the lease was lost meanwhile: another worker goes on from the last saved position. */
async function saveSlice(claimed: Claimed, slice: SliceResult, limit: number): Promise<boolean> {
  const scope = { accountId: claimed.account_id, siteId: claimed.site_id };
  const own = { ...scope, run: claimed.run };
  return db.transaction(async (tx) => {
    const mine = and(eq(chatSiteReads.siteId, scope.siteId), eq(chatSiteReads.accountId, scope.accountId), eq(chatSiteReads.lease, claimed.lease));
    const [held] = await tx.select({ liveRun: chatSiteReads.liveRun }).from(chatSiteReads).where(mine).for("update");
    if (!held) return false;
    await saveProducts(tx, own, slice.products);
    await savePages(tx, own, slice.pages);

    const [[saved], [texts]] = [
      await tx.select({ value: count() }).from(chatProducts).where(ofRun(chatProducts, own)),
      await tx.select({ value: sql<number>`count(DISTINCT ${chatTexts.url})::int` }).from(chatTexts).where(ofRun(chatTexts, own)),
    ];
    const products = saved?.value ?? 0;
    const counts = { products, pages: texts?.value ?? 0 };
    if (slice.position) {
      // Nothing to answer from yet: the first reading is used as it grows.
      const first = held.liveRun === null && products > 0;
      const live = first ? { liveRun: claimed.run, liveAt: sql`now()` } : {};
      // The seller tries the chat while the rest is read, and without a trial it is closed.
      if (first) await startTrial(scope.accountId, new Date(), tx);
      await tx.update(chatSiteReads).set({ ...counts, ...live, position: slice.position, leaseUntil: sql`now() + make_interval(secs => ${LEASE_SECONDS})` }).where(mine);
      return true;
    }

    const isUpdate = held.liveRun !== null && held.liveRun !== claimed.run;
    const [before] = isUpdate ? await tx.select({ value: count() }).from(chatProducts).where(ofRun(chatProducts, { ...scope, run: held.liveRun! })) : [];
    // Far fewer than last time: the website was probably down or refusing us, so nothing changes.
    const tooFew = isUpdate && products * 2 < Math.min(before?.value ?? 0, limit);
    const good = products > 0 && !tooFew && !(isUpdate && slice.stopped);
    if (good) {
      if (isUpdate) await replaceProducts(tx, own, held.liveRun!);
      else await startTrial(scope.accountId, new Date(), tx);
      await dropOthers(tx, scope, claimed.run);
    } else if (held.liveRun) await dropOthers(tx, scope, held.liveRun);
    await tx
      .update(chatSiteReads)
      .set({
        ...counts,
        ...(good ? { liveRun: claimed.run, liveAt: sql`now()`, fromFile: false } : {}),
        state: slice.stopped || tooFew ? "stopped" : "done",
        reason: slice.stopped ?? (tooFew ? "too_few" : null),
        position: null,
        lease: null,
        leaseUntil: null,
        endedAt: sql`now()`,
      })
      .where(mine);
    return true;
  });
}

/** Lets another worker go on with it, after a pause when the website needs one. */
const release = ({ site_id, lease }: Claimed, pauseMs = 0) =>
  db
    .update(chatSiteReads)
    .set({ lease: null, leaseUntil: null, nextAt: pauseMs ? sql`now() + make_interval(secs => ${pauseMs / 1000})` : null })
    .where(and(eq(chatSiteReads.siteId, site_id), eq(chatSiteReads.lease, lease)));

/** Works on one reading until it ends or the time is up. Null when none waits. */
async function workOnReading(until: number, { reader = siteReader, sliceMs = SLICE_MS, onEnded }: JobDeps, siteId?: string): Promise<"ended" | "paused" | "lost" | null> {
  const claimed = await claimReading(siteId);
  if (!claimed) return null;
  const limit = await productLimit({ accountId: claimed.account_id, siteId: claimed.site_id });
  let position = claimed.position ?? startPosition(claimed.website);
  for (;;) {
    const slice = await readSlice(position, { products: limit, sliceMs }, reader);
    if (!(await saveSlice(claimed, slice, limit))) return "lost";
    if (!slice.position) {
      await onEnded?.({ accountId: claimed.account_id, siteId: claimed.site_id });
      return "ended";
    }
    position = slice.position;
    if (slice.pauseMs) {
      await release(claimed, slice.pauseMs);
      return "paused";
    }
    if (Date.now() >= until) break;
  }
  await release(claimed);
  return "paused";
}

/** The job: each waiting reading in turn, until the time is up. Returns how many it worked on. */
export async function readWaitingSites(deps: JobDeps = {}, budgetMs = JOB_MS): Promise<number> {
  const until = Date.now() + budgetMs;
  let worked = 0;
  while (Date.now() < until && (await workOnReading(until, deps))) worked++;
  return worked;
}

/** Only this website's reading, right after the person asked for it. */
export const readSiteNow = ({ siteId }: ChatScope, deps: JobDeps = {}, budgetMs = JOB_MS) => workOnReading(Date.now() + budgetMs, deps, siteId);
