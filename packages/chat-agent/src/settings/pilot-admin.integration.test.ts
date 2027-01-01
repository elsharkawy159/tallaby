import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tallabyScope } from "../sites/chat-scope";
import { adminAuditLog, db, eq, users } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { setStoreChatPilot } from "./pilot-admin.server";
import { DEFAULT_CHAT_SETTINGS } from "./settings.dto";
import { readChatSettings, saveChatSettings } from "./settings.server";

describe.skipIf(!process.env.TEST_DATABASE_URL)("the pilot list (integration)", () => {
  let world: IsolationWorld;
  // The second seller's own user plays the admin.
  const admin = () => world.b.sellerId;
  const scope = () => (tallabyScope(world.a.sellerId, world.a.a1));
  const change = (actorId: string, pilot: boolean, storeId = world.a.a1) => setStoreChatPilot(actorId, { storeId, pilot, reason: "Pilot store" });
  const logged = () => db.select({ action: adminAuditLog.action, before: adminAuditLog.before, after: adminAuditLog.after, sellerId: adminAuditLog.sellerId }).from(adminAuditLog).where(eq(adminAuditLog.storeId, world.a.a1)).orderBy(adminAuditLog.createdAt);

  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
    await db.update(users).set({ role: "admin", isVerified: true, isSuspended: false }).where(eq(users.id, admin()));
  }, 60_000);
  // The audit rows stay: the table refuses a delete.
  afterAll(async () => world?.cleanup());

  it("changes for a real admin only, for this one store, and keeps the seller's settings", async () => {
    expect(await change(world.a.sellerId, true)).toEqual({ success: false, error: "not_admin" });
    expect(await change(admin(), true, randomUUID())).toEqual({ success: false, error: "not_found" });
    expect((await readChatSettings(scope())).pilot).toBe(false);

    await saveChatSettings(scope(), { ...DEFAULT_CHAT_SETTINGS, name: "نور" });
    expect(await change(admin(), true)).toEqual({ success: true, scope: scope() });
    expect(await readChatSettings(scope())).toMatchObject({ pilot: true, settings: { name: "نور" } });
    expect((await readChatSettings(tallabyScope(world.a.sellerId, world.a.a2))).pilot).toBe(false);
  });

  it("is logged once per real change", async () => {
    await change(admin(), true);
    await change(admin(), false);
    expect(await logged()).toEqual([
      { action: "set_store_chat_pilot", before: { pilot: false }, after: { pilot: true }, sellerId: world.a.sellerId },
      { action: "set_store_chat_pilot", before: { pilot: true }, after: { pilot: false }, sellerId: world.a.sellerId },
    ]);
  });
});
