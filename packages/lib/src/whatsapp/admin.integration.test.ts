import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import {
  listFailedWhatsAppMessages,
  listSellerWhatsAppMessages,
  retryWhatsAppMessages,
  updateWhatsAppAdminSettings,
} from "./admin.server";

/**
 * Admin › WhatsApp retry rules against the staging copy (ROADMAP.md F-109).
 * Every write is in a transaction that rolls back; the rows are `reply`
 * messages, so no seller, store or order is needed. The backend nudge is off
 * (no BACKEND_API_URL). Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("admin whatsapp (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const s = DB_SCHEMA;
  const adminId = randomUUID();
  const customerId = randomUUID();
  const sellerId = randomUUID();

  class Rollback extends Error {}
  type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
  const rolledBack = (run: (tx: Tx) => Promise<void>) =>
    db
      .transaction(async (tx) => {
        await run(tx);
        throw new Rollback();
      })
      .catch((error) => {
        if (!(error instanceof Rollback)) throw error;
      });

  const insertMessage = async (tx: Tx, status: string, extra: Partial<typeof s.whatsappMessages.$inferInsert> = {}) => {
    const [row] = await tx
      .insert(s.whatsappMessages)
      .values({
        provider: "meta",
        event: "reply",
        dedupeKey: `reply:qa-${randomUUID()}`,
        toPhone: "201012345678",
        kind: "text",
        status,
        attempts: 5,
        errorCode: status === "failed" ? 131026 : null,
        errorTitle: status === "failed" ? "Message undeliverable" : null,
        failedAt: status === "failed" ? sql`now()` : null,
        ...extra,
      })
      .returning({ id: s.whatsappMessages.id });
    return row!.id;
  };

  const statusOf = async (tx: Tx, ids: string[]) =>
    (await tx.select({ id: s.whatsappMessages.id, status: s.whatsappMessages.status, attempts: s.whatsappMessages.attempts, errorCode: s.whatsappMessages.errorCode }).from(s.whatsappMessages).where(inArray(s.whatsappMessages.id, ids)));

  beforeAll(async () => {
    vi.stubEnv("BACKEND_API_URL", "");
    for (const id of [adminId, customerId, sellerId]) {
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`qa-${id.slice(0, 8)}@example.test`}, 'authenticated', 'authenticated')`);
    }
    await db.update(s.users).set({ isGuest: false, role: "admin", isVerified: true, fullName: "QA Admin" }).where(eq(s.users.id, adminId));
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    for (const id of [sellerId, customerId, adminId]) await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    await client.end();
  });

  it("re-queues a failed message, resets attempts, clears the error and logs it", async () => {
    await rolledBack(async (tx) => {
      const id = await insertMessage(tx, "failed");
      const result = await retryWhatsAppMessages(adminId, [id], {}, tx);
      expect(result).toMatchObject({ success: true, data: { count: 1, dispatched: false } });
      expect(await statusOf(tx, [id])).toEqual([{ id, status: "queued", attempts: 0, errorCode: null }]);
      if (!result.success) return;
      const [audit] = await tx.select().from(s.adminAuditLog).where(eq(s.adminAuditLog.id, result.data.auditId));
      expect(audit).toMatchObject({ action: "retry_whatsapp_messages", actorId: adminId, targetType: "whatsapp_messages", targetId: id });
    });
  });

  it("moves a retried row to the active provider and keeps the old one in error_detail", async () => {
    await rolledBack(async (tx) => {
      await tx
        .insert(s.whatsappSettings)
        .values({ id: 1, provider: "twilio" })
        .onConflictDoUpdate({ target: s.whatsappSettings.id, set: { provider: "twilio" } });
      const id = await insertMessage(tx, "failed", { wamid: "wamid.QA-OLD" });
      const skipped = await insertMessage(tx, "skipped", { errorTitle: "provider_not_configured" });
      const result = await retryWhatsAppMessages(adminId, [id, skipped], {}, tx);
      expect(result).toMatchObject({ success: true, data: { count: 2 } });
      const rows = await tx
        .select({
          id: s.whatsappMessages.id,
          status: s.whatsappMessages.status,
          provider: s.whatsappMessages.provider,
          wamid: s.whatsappMessages.wamid,
          errorDetail: s.whatsappMessages.errorDetail,
        })
        .from(s.whatsappMessages)
        .where(inArray(s.whatsappMessages.id, [id, skipped]));
      const moved = rows.find((r) => r.id === id)!;
      expect(moved).toMatchObject({ status: "queued", provider: "twilio", wamid: null });
      expect(moved.errorDetail?.startsWith("retried from meta")).toBe(true);
      expect(moved.errorDetail).toBe("retried from meta wamid.QA-OLD");
      expect(rows.find((r) => r.id === skipped)).toMatchObject({ status: "queued", provider: "twilio", errorDetail: "retried from meta" });
      if (!result.success) return;
      const [audit] = await tx.select().from(s.adminAuditLog).where(eq(s.adminAuditLog.id, result.data.auditId));
      expect(JSON.stringify(audit?.before)).toContain("wamid.QA-OLD");
    });
  });

  it("refuses a skip other than provider_not_configured", async () => {
    await rolledBack(async (tx) => {
      const skipped = await insertMessage(tx, "skipped", { errorTitle: "opted_out" });
      expect(await retryWhatsAppMessages(adminId, [skipped], { confirmUnknown: true }, tx)).toEqual({ success: false, error: "not_retryable" });
    });
  });

  it("refuses unknown rows without confirmation, and changes nothing", async () => {
    await rolledBack(async (tx) => {
      const failed = await insertMessage(tx, "failed");
      const unknown = await insertMessage(tx, "unknown");
      expect(await retryWhatsAppMessages(adminId, [failed, unknown], {}, tx)).toEqual({ success: false, error: "unknown_needs_confirm" });
      const rows = await statusOf(tx, [failed, unknown]);
      expect(rows.map((r) => r.status).sort()).toEqual(["failed", "unknown"]);
      expect(await retryWhatsAppMessages(adminId, [failed, unknown], { confirmUnknown: true }, tx)).toMatchObject({ success: true, data: { count: 2 } });
      expect((await statusOf(tx, [failed, unknown])).every((r) => r.status === "queued")).toBe(true);
    });
  });

  it("refuses rows that are not failed or unknown, and missing ids", async () => {
    await rolledBack(async (tx) => {
      const failed = await insertMessage(tx, "failed");
      const delivered = await insertMessage(tx, "delivered");
      expect(await retryWhatsAppMessages(adminId, [failed, delivered], { confirmUnknown: true }, tx)).toEqual({ success: false, error: "not_retryable" });
      expect((await statusOf(tx, [failed]))[0]!.status).toBe("failed");
      expect(await retryWhatsAppMessages(adminId, [failed, randomUUID()], {}, tx)).toEqual({ success: false, error: "not_found" });
      expect(await retryWhatsAppMessages(adminId, [], {}, tx)).toEqual({ success: false, error: "invalid_input" });
    });
  });

  it("refuses a non-admin actor", async () => {
    await rolledBack(async (tx) => {
      const failed = await insertMessage(tx, "failed");
      expect(await retryWhatsAppMessages(customerId, [failed], {}, tx)).toEqual({ success: false, error: "not_admin" });
      await expect(listFailedWhatsAppMessages(customerId, {}, tx)).rejects.toThrow();
    });
  });

  it("lists failed messages with a masked phone", async () => {
    await rolledBack(async (tx) => {
      const id = await insertMessage(tx, "failed");
      const list = await listFailedWhatsAppMessages(adminId, { code: 131026 }, tx);
      const row = list.rows.find((r) => r.id === id);
      expect(row).toMatchObject({ status: "failed", provider: "meta", errorCode: 131026, maskedPhone: "+20 10•••••678" });
      expect(JSON.stringify(list)).not.toContain("201012345678");
    });
  });

  it("lists messages to sellers only, with the seller, store name and a masked phone", async () => {
    await rolledBack(async (tx) => {
      const name = `qa-wa-${sellerId.slice(0, 8)}`;
      await tx.update(s.users).set({ isGuest: false, role: "seller", fullName: "QA Seller" }).where(eq(s.users.id, sellerId));
      await tx.insert(s.sellers).values({
        id: sellerId,
        businessName: name,
        displayName: name,
        slug: name,
        subdomain: name,
        supportEmail: "wa@example.test",
        status: "approved",
      });
      const longStore = "S".repeat(80);
      const sellerRow = await insertMessage(tx, "delivered", {
        sellerId,
        event: "seller_store_offline",
        dedupeKey: `seller_store_offline:qa-${randomUUID()}`,
        kind: "template",
        templateName: "tallaby_seller_store_offline",
        templateLanguage: "ar",
        payload: { params: { store_name: longStore } },
        sentAt: sql`now()`,
        deliveredAt: sql`now()`,
      });
      const reply = await insertMessage(tx, "delivered");

      const list = await listSellerWhatsAppMessages(adminId, {}, tx);
      const row = list.rows.find((r) => r.id === sellerRow);
      expect(row).toMatchObject({
        event: "seller_store_offline",
        status: "delivered",
        sellerId,
        sellerName: name,
        sellerEmail: `qa-${sellerId.slice(0, 8)}@example.test`,
        storeName: "S".repeat(60),
        maskedPhone: "+20 10•••••678",
        readAt: null,
      });
      expect(row?.deliveredAt).not.toBeNull();
      expect(list.rows.some((r) => r.id === reply)).toBe(false);
      expect(JSON.stringify(list)).not.toContain("201012345678");
      expect(list.statusCounts.delivered).toBeGreaterThanOrEqual(1);
      expect(list.pageSize).toBe(50);

      const delivered = await listSellerWhatsAppMessages(adminId, { status: "delivered" }, tx);
      expect(delivered.rows.every((r) => r.status === "delivered")).toBe(true);
      expect(delivered.total).toBe(delivered.statusCounts.delivered);
      const failed = await listSellerWhatsAppMessages(adminId, { status: "failed" }, tx);
      expect(failed.rows.some((r) => r.id === sellerRow)).toBe(false);
      // An unknown status is ignored: every seller row again.
      const any = await listSellerWhatsAppMessages(adminId, { status: "nope", page: "x" }, tx);
      expect(any.page).toBe(1);
      expect(any.total).toBe(list.total);

      await expect(listSellerWhatsAppMessages(customerId, {}, tx)).rejects.toThrow();
    });
  });

  it("refuses a seller price above 0 and saves free settings", async () => {
    await rolledBack(async (tx) => {
      const form = {
        enabled: false,
        storesDefaultOn: false,
        sellerPriceUsdCents: 1,
        metaRateMicros: { utility: 3700, authentication: 3600, marketing: 64400, service: 3600 },
        eventsEnabled: ["order_placed"],
        provider: "twilio",
        twilioFeeMicros: 5000,
      };
      // The stored provider stays 'twilio', so saving with the switch off asks the backend nothing.
      await tx
        .insert(s.whatsappSettings)
        .values({ id: 1, provider: "twilio" })
        .onConflictDoUpdate({ target: s.whatsappSettings.id, set: { provider: "twilio" } });
      expect(await updateWhatsAppAdminSettings(adminId, form, tx)).toEqual({ success: false, error: "price_needs_approval" });
      const saved = await updateWhatsAppAdminSettings(adminId, { ...form, sellerPriceUsdCents: 0 }, tx);
      expect(saved.success).toBe(true);
      const [row] = await tx.select().from(s.whatsappSettings).where(eq(s.whatsappSettings.id, 1));
      expect(row).toMatchObject({ sellerPriceUsdCents: 0, eventsEnabled: ["order_placed"], provider: "twilio", twilioFeeMicros: 5000, updatedBy: adminId });
      // Moving to Meta needs the backend to report Meta's env complete; with no backend it is refused.
      expect(await updateWhatsAppAdminSettings(adminId, { ...form, sellerPriceUsdCents: 0, provider: "meta" }, tx)).toEqual({
        success: false,
        error: "provider_not_configured",
      });
    });
  });
});
