import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { createIsolationWorld, type IsolationWorld } from "../stores/isolation.fixtures";
import { archiveStore } from "../stores/server";
import {
  connectIdentifierIntegration,
  disconnectStoreIntegration,
  getStorefrontTracking,
  listStoreIntegrations,
  savePixelIds,
} from "./store-integrations.server";
import { canUseGoogleSheets, createStoreSpreadsheet, disconnectGoogleSheets, exportStoreOrdersToSheet, listStoresForDailySheetExport, saveGoogleSheetsConnection } from "./google-sheets.server";

/**
 * Store apps (PLAN.md §9.1, P7-02) and tenant isolation test 6 (§17): a
 * store's tracking ids are visible on that store only. Skipped when
 * TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("store integrations (integration)", { timeout: 30_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  let w: IsolationWorld;

  beforeAll(async () => {
    w = await createIsolationWorld(db);
  }, 60_000);

  afterAll(async () => {
    await w?.cleanup();
    await client.end();
  });

  it("connects a pixel on one store only, with the normalised id", async () => {
    const result = await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a1, "meta_pixel", " 1234 5678 9012 345 ", db);
    expect(result).toMatchObject({ success: true, data: { provider: "meta_pixel", status: "connected", identifier: "123456789012345" } });

    expect(await listStoreIntegrations(w.a.sellerId, w.a.a1, db)).toEqual([
      expect.objectContaining({ provider: "meta_pixel", identifier: "123456789012345" }),
    ]);
    expect(await listStoreIntegrations(w.a.sellerId, w.a.a2, db)).toEqual([]);
  });

  it("6. A2 and B1 storefronts never get A1's ids", async () => {
    await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a1, "google_analytics", "G-AAAAAA1111", db);
    expect(await getStorefrontTracking(w.a.a1, db)).toEqual({
      metaPixelIds: ["123456789012345"],
      ga4MeasurementId: "G-AAAAAA1111",
      gtmContainerId: null,
      tiktokPixelIds: [],
      snapPixelIds: [],
      // F-30 defaults: Lead is off, everything else on, Purchase at order.
      metaBlockedEvents: ["Lead"],
    });
    const none = { metaPixelIds: [], ga4MeasurementId: null, gtmContainerId: null, tiktokPixelIds: [], snapPixelIds: [] };
    expect(await getStorefrontTracking(w.a.a2, db)).toEqual(none);
    expect(await getStorefrontTracking(w.b.b1, db)).toEqual(none);
    expect(await getStorefrontTracking("not-a-uuid", db)).toEqual(none);
  });

  it("Google Sheets needs Plus or Pro (F-204), except a connection from before the locks", async () => {
    process.env.INTEGRATIONS_ENCRYPTION_KEY ??= "ab".repeat(32);
    const { sellerId, a1 } = w.a;
    const setPlan = (seller: string, values: Partial<typeof DB_SCHEMA.sellers.$inferInsert>) => db.update(DB_SCHEMA.sellers).set(values).where(eq(DB_SCHEMA.sellers.id, seller));
    const mine = and(eq(DB_SCHEMA.storeIntegrations.storeId, a1), eq(DB_SCHEMA.storeIntegrations.provider, "google_sheets"));
    const made = (createdAt: string) => db.update(DB_SCHEMA.storeIntegrations).set({ createdAt, config: { spreadsheetId: "s".repeat(44) } }).where(mine);
    const save = () => saveGoogleSheetsConnection(sellerId, sellerId, a1, { refreshToken: "r", scopes: [] }, db);
    const listed = async () => (await listStoresForDailySheetExport(db)).some((row) => row.storeId === a1);
    const google = { clientId: "c", clientSecret: "s" };
    const calls: string[] = [];
    // Google is never asked when the plan refuses; when it is, it says no and nothing leaves the process.
    const fetchImpl = (async (url: unknown) => (calls.push(String(url)), new Response("{}", { status: 400 }))) as unknown as typeof fetch;
    const refused = { success: false, error: "plan_required" };

    // Another seller's paid plan opens nothing here.
    await setPlan(w.b.sellerId, { plan: "pro" });
    await setPlan(sellerId, { plan: "free" });
    expect(await save()).toEqual(refused);
    expect(await db.select().from(DB_SCHEMA.storeIntegrations).where(mine)).toEqual([]);

    await setPlan(sellerId, { plan: "basic", planExpiresAt: null, planGraceUntil: null });
    expect(await save()).toMatchObject({ success: true });
    await made("2027-03-01T00:00:00Z");
    expect(await listed()).toBe(true);

    // The plan ended, grace days too.
    await setPlan(sellerId, { planExpiresAt: "2020-01-01T00:00:00Z", planGraceUntil: "2020-01-08T00:00:00Z" });
    expect(await canUseGoogleSheets(sellerId, a1, db)).toBe(false);
    expect(await listed()).toBe(false);
    expect(await save()).toEqual(refused);
    expect(await createStoreSpreadsheet(sellerId, a1, { title: "t", headers: [] }, google, { q: db, fetchImpl })).toEqual(refused);
    expect(await exportStoreOrdersToSheet(sellerId, a1, google, { q: db, fetchImpl })).toEqual(refused);
    expect(calls).toEqual([]);

    // From before the locks: exports and reconnects on Free.
    await setPlan(sellerId, { plan: "free" });
    await made("2026-12-01T00:00:00Z");
    expect(await listed()).toBe(true);
    expect(await save()).toMatchObject({ success: true });
    expect(await exportStoreOrdersToSheet(sellerId, a1, google, { q: db, fetchImpl })).not.toEqual(refused);
    expect(calls.length).toBeGreaterThan(0);

    // Disconnecting works on every plan, and connecting again is then new.
    await made("2027-03-01T00:00:00Z");
    expect(await disconnectGoogleSheets(sellerId, a1, { q: db, fetchImpl })).toEqual({ success: true, data: null });
    expect(await save()).toEqual(refused);
  });

  it("updates in place instead of adding a second row", async () => {
    await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a1, "meta_pixel", "9999999999999999", db);
    const rows = await db
      .select()
      .from(DB_SCHEMA.storeIntegrations)
      .where(eq(DB_SCHEMA.storeIntegrations.storeId, w.a.a1));
    expect(rows.filter((row) => row.provider === "meta_pixel")).toHaveLength(1);
    expect((await getStorefrontTracking(w.a.a1, db)).metaPixelIds).toEqual(["9999999999999999"]);
  });

  it("B cannot read, connect or disconnect A's apps", async () => {
    expect(await listStoreIntegrations(w.b.sellerId, w.a.a1, db)).toBeNull();
    expect(await connectIdentifierIntegration(w.b.sellerId, w.b.sellerId, w.a.a1, "meta_pixel", "123456789012345", db)).toEqual({
      success: false,
      error: "not_found",
    });
    expect(await disconnectStoreIntegration(w.b.sellerId, w.a.a1, "meta_pixel", db)).toEqual({ success: false, error: "not_found" });
    expect((await getStorefrontTracking(w.a.a1, db)).metaPixelIds).toEqual(["9999999999999999"]);
  });

  it("refuses bad ids and unknown providers", async () => {
    expect(await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a2, "google_tag_manager", "GTM-<x>", db)).toEqual({
      success: false,
      error: "invalid_id",
    });
    expect(await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a2, "custom_code", "x", db)).toEqual({
      success: false,
      error: "unsupported",
    });
  });

  it("F-103: TikTok and Snap pixels reach only their own store's storefront", async () => {
    expect(await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a2, "tiktok_pixel", " c4a1b2c3d4e5f6g7h8i9 ", db)).toMatchObject({
      success: true,
      data: { provider: "tiktok_pixel", identifier: "C4A1B2C3D4E5F6G7H8I9" },
    });
    expect(
      await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a2, "snapchat_pixel", "0F6C4C5A-1B2C-4D3E-8F90-123456789ABC", db),
    ).toMatchObject({ success: true, data: { provider: "snapchat_pixel", identifier: "0f6c4c5a-1b2c-4d3e-8f90-123456789abc" } });
    expect(await getStorefrontTracking(w.a.a2, db)).toMatchObject({
      tiktokPixelIds: ["C4A1B2C3D4E5F6G7H8I9"],
      snapPixelIds: ["0f6c4c5a-1b2c-4d3e-8f90-123456789abc"],
    });
    expect(await getStorefrontTracking(w.a.a1, db)).toMatchObject({ tiktokPixelIds: [], snapPixelIds: [] });
    expect(await getStorefrontTracking(w.b.b1, db)).toMatchObject({ tiktokPixelIds: [], snapPixelIds: [] });
    await disconnectStoreIntegration(w.a.sellerId, w.a.a2, "tiktok_pixel", db);
    await disconnectStoreIntegration(w.a.sellerId, w.a.a2, "snapchat_pixel", db);
    expect(await getStorefrontTracking(w.a.a2, db)).toMatchObject({ tiktokPixelIds: [], snapPixelIds: [] });
  });

  it("F-120: saves several pixels on one store, main one first, and only for its own seller", async () => {
    const ids = ["9999999999999999", "123456789012345"];
    expect(await savePixelIds(w.b.sellerId, w.b.sellerId, w.a.a1, "meta_pixel", ids, db)).toEqual({ success: false, error: "not_found" });
    expect(await savePixelIds(w.a.sellerId, w.a.sellerId, w.a.a1, "meta_pixel", ids, db)).toMatchObject({
      success: true,
      data: { identifier: ids[0], details: { pixelIds: ids } },
    });
    expect((await getStorefrontTracking(w.a.a1, db)).metaPixelIds).toEqual(ids);
    expect((await getStorefrontTracking(w.a.a2, db)).metaPixelIds).toEqual([]);
    await savePixelIds(w.a.sellerId, w.a.sellerId, w.a.a1, "meta_pixel", [ids[1]], db);
    expect((await getStorefrontTracking(w.a.a1, db)).metaPixelIds).toEqual([ids[1]]);
  });

  it("disconnecting removes the id from the storefront", async () => {
    expect(await disconnectStoreIntegration(w.a.sellerId, w.a.a1, "google_analytics", db)).toEqual({ success: true, data: null });
    expect((await getStorefrontTracking(w.a.a1, db)).ga4MeasurementId).toBeNull();
  });

  it("archived stores are read-only", async () => {
    await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a2, "google_tag_manager", "GTM-ABC1234", db);
    expect(await archiveStore(w.a.sellerId, w.a.a2, db)).toMatchObject({ success: true });
    expect(await connectIdentifierIntegration(w.a.sellerId, w.a.sellerId, w.a.a2, "meta_pixel", "123456789012345", db)).toEqual({
      success: false,
      error: "store_read_only",
    });
    expect(await disconnectStoreIntegration(w.a.sellerId, w.a.a2, "google_tag_manager", db)).toEqual({
      success: false,
      error: "store_read_only",
    });
  });
});
