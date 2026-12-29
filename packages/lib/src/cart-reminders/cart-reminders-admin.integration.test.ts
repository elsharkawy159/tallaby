import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const ready = vi.hoisted(() => ({ settings: null as { enabled: boolean; provider: string } | null, locales: new Set<string>() }));
vi.mock("../whatsapp/settings.server", async (original) => ({ ...(await original<object>()), getWhatsAppSettings: async () => ready.settings }));
vi.mock("./cart-reminders-run.server", async (original) => ({ ...(await original<object>()), approvedCartReminderLocales: async () => ready.locales }));

/** Admin › WhatsApp › Cart reminders against a real Postgres with 0221. Each write is rolled back; the backend is mocked. */
describe.skipIf(!TEST_DATABASE_URL)("cart reminders admin (integration)", () => {
  const adminId = randomUUID();
  const sellerId = randomUUID();
  let lib: typeof import("./cart-reminders-admin.server");
  let d: typeof import("@workspace/db");
  let reminderSender: { status: string } | null = null;
  class Undo extends Error {}

  type Tx = Parameters<Parameters<(typeof import("@workspace/db"))["db"]["transaction"]>[0]>[0];
  const inUndone = async (work: (tx: Tx) => Promise<void>) => {
    await expect(
      d.db.transaction(async (tx) => {
        await work(tx);
        throw new Undo();
      }),
    ).rejects.toBeInstanceOf(Undo);
  };
  const enabled = async (tx: Tx, channel: "whatsapp" | "email") =>
    (await lib.getCartRemindersAdmin(adminId, tx)).channels.find((row) => row.channel === channel)!.enabled;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    lib = await import("./cart-reminders-admin.server");
    await createAuthUsers(adminId, sellerId);
    await d.db.insert(d.users).values([
      { id: adminId, isGuest: false, role: "admin", isVerified: true },
      { id: sellerId, isGuest: false, role: "seller", isVerified: true },
    ]);
    vi.stubEnv("BACKEND_API_URL", "https://backend.example.com");
    vi.stubEnv("INTERNAL_API_SECRET", "test-secret");
    vi.stubGlobal("fetch", async () => Response.json({ configured: {}, providers: { twilio: { ready: true, reminderSender } } }));
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    await d?.db.delete(d.users).where(d.inArray(d.users.id, [adminId, sellerId]));
  });
  beforeEach(() => {
    ready.settings = { enabled: true, provider: "twilio" };
    ready.locales = new Set(["ar", "en"]);
    reminderSender = { status: "ONLINE" };
  });

  it("turns each app on and off by itself, logged", async () => {
    await inUndone(async (tx) => {
      expect(await enabled(tx, "email")).toBe(false);
      expect(await lib.setCartReminderSwitch(adminId, "email", true, tx)).toEqual({ success: true });
      expect([await enabled(tx, "email"), await enabled(tx, "whatsapp")]).toEqual([true, false]);
      expect(await lib.setCartReminderSwitch(adminId, "whatsapp", true, tx)).toEqual({ success: true });
      expect(await lib.setCartReminderSwitch(adminId, "email", false, tx)).toEqual({ success: true });
      expect([await enabled(tx, "email"), await enabled(tx, "whatsapp")]).toEqual([false, true]);
      const audits = await tx.select({ action: d.adminAuditLog.action }).from(d.adminAuditLog).where(d.eq(d.adminAuditLog.actorId, adminId));
      expect(audits).toEqual(Array.from({ length: 3 }, () => ({ action: "set_cart_reminders" })));
    });
  });

  it("keeps WhatsApp off until it can send, and always lets it be turned off", async () => {
    await inUndone(async (tx) => {
      const turnOn = () => lib.setCartReminderSwitch(adminId, "whatsapp", true, tx);
      ready.locales = new Set();
      expect(await turnOn()).toEqual({ success: false, error: "template_not_approved" });
      reminderSender = null;
      expect(await turnOn()).toEqual({ success: false, error: "no_reminder_number" });
      ready.settings = { enabled: true, provider: "meta" };
      expect(await turnOn()).toEqual({ success: false, error: "whatsapp_off" });
      expect(await enabled(tx, "whatsapp")).toBe(false);
      expect((await lib.getCartRemindersAdmin(adminId, tx)).whatsapp).toEqual({ on: false, reminderNumber: false, approved: [] });
      expect(await lib.setCartReminderSwitch(adminId, "whatsapp", false, tx)).toEqual({ success: true });
    });
  });

  it("does nothing for anyone but an admin", async () => {
    await inUndone(async (tx) => {
      expect(await lib.setCartReminderSwitch(sellerId, "email", true, tx)).toEqual({ success: false, error: "not_admin" });
      await expect(lib.getCartRemindersAdmin(sellerId, tx)).rejects.toThrow();
    });
  });
});
