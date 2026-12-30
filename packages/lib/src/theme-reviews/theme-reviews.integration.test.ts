import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import type { IsolationWorld } from "../stores/isolation.fixtures";

/**
 * Theme reviews (0240, ROADMAP.md F-122f) against a local Postgres. Throwaway
 * sellers; runs only when TEST_DATABASE_URL is set, never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("theme reviews (integration)", { timeout: 120_000 }, () => {
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("./server")), ...(await import("../admin/theme-reviews-admin.server")), ...(await import("../admin/todo.server")) });
  let m: Awaited<ReturnType<typeof load>>;
  let w: IsolationWorld;
  let themeKey = "";
  const admin = randomUUID();

  const write = (body: string, rating = 5) => m.saveThemeReview(w.a.sellerId, w.a.a1, { themeKey, rating, body });
  const own = async () => (await m.getThemeReviewState(w.a.sellerId, w.a.a1))?.review;
  const waiting = async () => (await m.listThemeReviewsForAdmin("pending")).find((row) => row.sellerId === w.a.sellerId);
  const publicOnes = async () => (await m.listPublishedThemeReviews()).filter((row) => row.storeName.length > 0 && row.body.startsWith(w.a.a1Sub));

  beforeAll(async () => {
    m = await load();
    const { createIsolationWorld } = await import("../stores/isolation.fixtures");
    w = await createIsolationWorld(m.db);
    await createAuthUsers(admin);
    await m.db.insert(m.users).values({ id: admin, isGuest: false, role: "admin", isVerified: true });
    const [store] = await m.db.select({ key: m.stores.templateKey }).from(m.stores).where(m.eq(m.stores.id, w.a.a1));
    themeKey = store!.key;
  }, 120_000);

  afterAll(async () => {
    await w?.cleanup();
    if (m) await m.db.delete(m.users).where(m.eq(m.users.id, admin));
  });

  it("only the store's own seller, for the theme the store published", async () => {
    expect(await m.getThemeReviewState(w.a.sellerId, w.a.a1)).toEqual({ themeKey, review: null });
    // Another seller's store, in both directions.
    expect(await m.getThemeReviewState(w.b.sellerId, w.a.a1)).toBeNull();
    expect(await m.saveThemeReview(w.b.sellerId, w.a.a1, { themeKey, rating: 1, body: "x" })).toEqual({ success: false, error: "not_allowed" });
    expect(await m.saveThemeReview(w.a.sellerId, w.a.a1, { themeKey: "another-theme", rating: 5, body: "x" })).toEqual({ success: false, error: "theme_changed" });

    // The store moved to a theme it never published.
    const { offeredTemplates } = await import("../store-sites/template-rows.server");
    const other = offeredTemplates().find(({ key }) => key !== themeKey)!.key;
    const use = (key: string) => m.db.update(m.stores).set({ templateKey: key }).where(m.eq(m.stores.id, w.a.a1));
    await use(other);
    expect(await m.getThemeReviewState(w.a.sellerId, w.a.a1)).toBeNull();
    expect(await m.saveThemeReview(w.a.sellerId, w.a.a1, { themeKey: other, rating: 5, body: "x" })).toEqual({ success: false, error: "not_allowed" });
    await use(themeKey);
  });

  it("waits for an admin, goes public, and waits again after an edit", async () => {
    const text = `${w.a.a1Sub} easy to edit`;
    expect(await write(text)).toEqual({ success: true, wasPublic: false });
    expect(await own()).toEqual({ rating: 5, body: text, reply: null, status: "pending" });
    expect(await publicOnes()).toEqual([]);
    const first = (await waiting())!;
    expect((await m.listTodoForAdmin("theme_review", 100)).map((row) => row.id)).toContain(first.id);

    const publish = { reviewId: first.id, status: "published", reply: "Thank you", writtenAt: first.writtenAt };
    expect(await m.decideThemeReviewByAdmin(w.b.sellerId, publish)).toEqual({ success: false, error: "not_admin" });
    expect(await m.decideThemeReviewByAdmin(admin, publish)).toEqual({ success: true });
    expect(await publicOnes()).toMatchObject([{ themeKey, rating: 5, body: text, reply: "Thank you" }]);

    // The same text again keeps it public.
    expect(await write(text)).toEqual({ success: true, wasPublic: false });
    expect((await own())?.status).toBe("published");

    // An edit takes it off the page, and the admin can't approve text they haven't read.
    expect(await write(`${text}, but slow`, 3)).toEqual({ success: true, wasPublic: true });
    expect(await publicOnes()).toEqual([]);
    expect(await m.decideThemeReviewByAdmin(admin, publish)).toEqual({ success: false, error: "changed" });
    const edited = (await waiting())!;
    expect(edited.id).toBe(first.id);
    expect(await m.decideThemeReviewByAdmin(admin, { reviewId: edited.id, status: "hidden", reply: null, writtenAt: edited.writtenAt })).toEqual({ success: true });
    expect(await own()).toMatchObject({ rating: 3, reply: null, status: "hidden" });
    expect(await publicOnes()).toEqual([]);

    const audit = await m.db.select({ action: m.adminAuditLog.action }).from(m.adminAuditLog).where(m.eq(m.adminAuditLog.targetId, first.id));
    expect(audit.map((row) => row.action).sort()).toEqual(["hide_theme_review", "publish_theme_review"]);
  });
});
