import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { inArray } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@workspace/db/schema";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import { listAccountDeletionsForAdmin } from "./account-deletions-admin.server";
import { listAdRequestsForAdmin } from "./ads-admin.server";
import { listAppRequestsForAdmin } from "./app-requests-admin.server";
import { listMediaBuyerReports, listMediaBuyersAdmin } from "./media-buyers-admin.server";
import { listThemeRequestsForAdmin } from "./theme-requests-admin.server";

/**
 * The order of the admin review queues (F-156, docs/admin-design.md): waiting
 * items first, the longest wait on top; finished ones newest first. Skipped
 * without TEST_DATABASE_URL; deletes its own rows.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("admin review queues (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 2 });
  const db = drizzle(client, { schema: s });
  const sellers = Array.from({ length: 4 }, () => randomUUID());
  const categoryId = randomUUID();
  const products = Array.from({ length: 4 }, () => randomUUID());
  const ids = {
    app: sellers.map(() => randomUUID()),
    theme: sellers.map(() => randomUUID()),
    report: sellers.map(() => randomUUID()),
    ad: sellers.map(() => randomUUID()),
    deletion: sellers.map(() => randomUUID()),
  };
  const day = (n: number) => new Date(Date.UTC(2026, 0, n, 10)).toISOString();
  /** Positions of our rows, in the order the list gives them. */
  const order = (mine: string[], rows: string[]) => rows.map((id) => mine.indexOf(id)).filter((index) => index >= 0);

  beforeAll(async () => {
    await createAuthUsers(...sellers);
    await db.insert(s.users).values(sellers.map((id) => ({ id, isGuest: false, role: "seller" as const })));
    await db.insert(s.sellers).values(
      sellers.map((id, i) => {
        const slug = `queue-${id.slice(0, 8)}`;
        return { id, businessName: `Queue ${i}`, displayName: `Queue ${i}`, slug, subdomain: slug, supportEmail: "queue@example.test", status: "approved" as const };
      }),
    );
    const stores = await db.select({ id: s.stores.id, sellerId: s.stores.sellerId }).from(s.stores).where(inArray(s.stores.sellerId, sellers));
    const storeOf = (sellerId: string) => stores.find((store) => store.sellerId === sellerId)!.id;
    await db.insert(s.categories).values({ id: categoryId, name: "Queue", slug: `queue-${categoryId}`, level: 1 });
    await db.insert(s.products).values(products.map((id, i) => ({ id, categoryId, sellerId: sellers[i]!, storeId: storeOf(sellers[i]!), quantity: 1, price: { base: 1, list: 1, final: 1 } })));

    // Row i was sent on day[i]: 0 and 1 wait (1 the longest), 2 and 3 are finished.
    const sent = [day(20), day(5), day(1), day(10)];
    const appStatus = ["requested", "requested", "enabled", "declined"];
    await db.insert(s.storeAppRequests).values(
      sellers.map((sellerId, i) => ({
        id: ids.app[i],
        sellerId,
        storeId: storeOf(sellerId),
        appKey: "sms",
        status: appStatus[i],
        createdAt: sent[i],
        // The one asked for first was answered last.
        reviewedAt: i === 2 ? day(28) : i === 3 ? day(11) : null,
      })),
    );
    const themeStatus = ["new", "new", "in_progress", "ready"];
    await db.insert(s.themeRequests).values(
      sellers.map((sellerId, i) => ({ id: ids.theme[i], sellerId, description: "Theme", status: themeStatus[i], createdAt: sent[i] })),
    );
    const buyerStatus = ["pending", "pending", "approved", "approved"];
    await db.insert(s.mediaBuyers).values(
      sellers.map((userId, i) => ({
        userId,
        displayName: `Buyer ${i}`,
        about: "Runs ad campaigns for online stores.",
        chargeModel: "fixed",
        email: "buyer@example.test",
        phone: "+201012345678",
        status: buyerStatus[i],
        updatedAt: sent[i],
      })),
    );
    const reportStatus = ["open", "open", "resolved", "resolved"];
    await db.insert(s.mediaBuyerReports).values(
      sellers.map((sellerId, i) => ({ id: ids.report[i], sellerId, buyerUserId: sellers[2]!, reason: "Late", status: reportStatus[i], createdAt: sent[i] })),
    );
    const adStatus = ["pending", "pending", "completed", "rejected"] as const;
    await db.insert(s.adCampaignRequests).values(
      sellers.map((sellerId, i) => ({
        id: ids.ad[i],
        sellerId,
        productId: products[i]!,
        packageKey: "starter",
        amount: "100",
        payerPhone: "01012345678",
        status: adStatus[i],
        createdAt: sent[i],
      })),
    );
    const deletionStatus = ["pending", "pending", "cancelled", "purged"];
    await db.insert(s.sellerAccountDeletions).values(
      sellers.map((sellerId, i) => ({
        id: ids.deletion[i],
        sellerId,
        email: "queue@example.test",
        requestedAt: sent[i],
        purgeAfter: new Date(Date.parse(sent[i]!) + 30 * 86_400_000).toISOString(),
        status: deletionStatus[i],
      })),
    );
  });

  afterAll(async () => {
    if (TEST_DATABASE_URL) {
      await db.delete(s.sellerAccountDeletions).where(inArray(s.sellerAccountDeletions.sellerId, sellers));
      await db.delete(s.mediaBuyers).where(inArray(s.mediaBuyers.userId, sellers));
      await db.delete(s.adCampaignRequests).where(inArray(s.adCampaignRequests.id, ids.ad));
      await db.delete(s.products).where(inArray(s.products.id, products));
      await db.delete(s.users).where(inArray(s.users.id, sellers));
      await db.delete(s.categories).where(inArray(s.categories.id, [categoryId]));
    }
    await client.end();
  });

  it("app requests: the longest wait first; reviewed ones by when they were answered", async () => {
    const list = async (view: "open" | "reviewed") => order(ids.app, (await listAppRequestsForAdmin(view, db)).map((row) => row.id));
    expect(await list("open")).toEqual([1, 0]);
    expect(await list("reviewed")).toEqual([2, 3]);
  });

  it("theme requests: new ones before started ones, oldest first; finished newest first", async () => {
    const list = async (filter: "open" | "new" | "all") => order(ids.theme, (await listThemeRequestsForAdmin(filter, db)).map((row) => row.id));
    expect(await list("open")).toEqual([1, 0, 2]);
    expect(await list("new")).toEqual([1, 0]);
    expect(await list("all")).toEqual([0, 3, 1, 2]);
  });

  it("media buyers and their reports: the longest wait first", async () => {
    const buyers = async (status: "pending" | "approved") => order(sellers, (await listMediaBuyersAdmin(status, db)).map((row) => row.userId));
    expect(await buyers("pending")).toEqual([1, 0]);
    expect(await buyers("approved")).toEqual([3, 2]);
    expect(order(ids.report, (await listMediaBuyerReports("open", db)).map((row) => row.id))).toEqual([1, 0]);
  });

  it("ad requests: pending first, the oldest on top, then the rest newest first", async () => {
    const { rows, total } = await listAdRequestsForAdmin({ status: null, sellerId: null, q: "Queue", page: 1 }, db);
    expect(order(ids.ad, rows.map((row) => row.id))).toEqual([1, 0, 3, 2]);
    expect(total).toBeGreaterThanOrEqual(4);
  });

  it("account deletions: waiting by due date, finished apart from them", async () => {
    const list = async (view: "waiting" | "finished") => order(ids.deletion, (await listAccountDeletionsForAdmin(1, view, db)).rows.map((row) => row.id));
    expect(await list("waiting")).toEqual([1, 0]);
    expect(await list("finished")).toEqual([3, 2]);
  });
});
