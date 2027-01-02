import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";

/** Every store's blog posts for the admin (F-215). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("Store blogs for the admin (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 8);
  const storeIds: string[] = [];
  let d: typeof import("@workspace/db");
  let list: typeof import("./store-blogs-admin.server").listStorePostsForAdmin;

  async function makeStore(name: string, published: boolean) {
    const sellerId = randomUUID();
    await createAuthUsers(sellerId);
    await d.db.insert(d.users).values({ id: sellerId, fullName: name, isGuest: false, role: "seller" }).onConflictDoNothing();
    await d.db.insert(d.sellers).values({ id: sellerId, businessName: name, displayName: name, slug: name, subdomain: name, supportEmail: `${name}@example.com`, status: "approved" });
    const siteStatus = published ? "published" : "draft";
    const found = await d.db.update(d.stores).set({ name, siteStatus }).where(d.eq(d.stores.sellerId, sellerId)).returning({ id: d.stores.id });
    const id = found[0]?.id ?? (await d.db.insert(d.stores).values({ sellerId, name, slug: name, subdomain: name, isPrimary: true, siteStatus }).returning({ id: d.stores.id }))[0]!.id;
    storeIds.push(id);
    return id;
  }

  async function post(storeId: string, slug: string, status: string, kind = "blog") {
    const [collection] = await d.db
      .insert(d.cmsCollections)
      .values({ storeId, kind, name: kind, slug: kind })
      .onConflictDoUpdate({ target: [d.cmsCollections.storeId, d.cmsCollections.slug], set: { name: kind } })
      .returning({ id: d.cmsCollections.id });
    await d.db.insert(d.cmsItems).values({
      collectionId: collection!.id,
      storeId,
      slug: `${slug}-${tag}`,
      status,
      data: { title: `${slug} ${tag}`, body: "<p>Long</p>" },
      publishedAt: status === "published" ? new Date().toISOString() : null,
    });
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    ({ listStorePostsForAdmin: list } = await import("./store-blogs-admin.server"));
    const open = await makeStore(`open-${tag}`, true);
    const offline = await makeStore(`offline-${tag}`, false);
    await post(open, "first", "published");
    await post(open, "second", "draft");
    await post(open, "recipe", "published", "recipes");
    await post(offline, "third", "published");
  }, 120_000);

  afterAll(async () => {
    if (d && storeIds.length) await d.db.delete(d.cmsCollections).where(inArray(d.cmsCollections.storeId, storeIds));
  });

  it("lists the posts of all stores, without their other collections", async () => {
    const { rows, total, stores } = await list({ q: tag, status: null, page: 1 });
    expect({ total, stores }).toEqual({ total: 3, stores: 2 });
    expect(rows.map((row) => row.title.split(" ")[0]).sort()).toEqual(["first", "second", "third"]);
    const of = (name: string) => rows.find((row) => row.title.startsWith(name))!;
    expect(of("first")).toMatchObject({ live: true, storeName: `open-${tag}`, sellerName: `open-${tag}`, status: "published" });
    expect(of("second")).toMatchObject({ live: false, publishedAt: null });
    // Published on a website that isn't.
    expect(of("third").live).toBe(false);
  });

  it("filters by status, title and store, and pages", async () => {
    expect((await list({ q: tag, status: "draft", page: 1 })).total).toBe(1);
    expect((await list({ q: `offline-${tag}`, status: null, page: 1 })).rows.map((row) => row.slug)).toEqual([`third-${tag}`]);
    expect(await list({ q: tag, status: null, page: 2 })).toMatchObject({ rows: [], total: 3 });
  });
});
