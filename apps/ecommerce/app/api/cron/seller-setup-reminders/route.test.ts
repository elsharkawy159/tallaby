import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runSetupReminders } from "@workspace/lib/sellers";
import { GET } from "./route";

const counts = vi.hoisted(() => ({ setup: 0, all: 0 }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/sellers", () => ({ SETUP_REMINDER_DAILY_CAP: 25, runSetupReminders: vi.fn(async () => ({ sent: 1 })) }));
vi.mock("@workspace/lib/sellers/setup-reminders/server", () => ({
  countSetupRemindersSentToday: async () => counts.setup,
  loadSetupReminderSellers: async () => [],
}));
vi.mock("@workspace/lib/emails/seller-insights/server", () => ({ countSellerRemindersToday: async () => counts.all }));

const request = (secret: string) =>
  new NextRequest("https://tallaby.com/api/cron/seller-setup-reminders", { headers: { authorization: `Bearer ${secret}` } });

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "cron-only");
  vi.stubEnv("INTERNAL_API_SECRET", "email-only");
  vi.stubEnv("BACKEND_API_URL", "https://backend.example/");
  vi.mocked(runSetupReminders).mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("hourly seller reminders", () => {
  it("rejects an unauthorized job before doing anything", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect((await GET(request("wrong"))).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
    expect(runSetupReminders).not.toHaveBeenCalled();
  });

  it("runs the trial emails first, then the setup reminders with what's left of the shared cap", async () => {
    Object.assign(counts, { setup: 10, all: 55 });
    const fetch = vi.fn(async (url: string) =>
      Response.json(url.endsWith("/seller-store-offline") ? { status: "done", queued: 3 } : { soon: { sent: 2 } }),
    );
    vi.stubGlobal("fetch", fetch);
    const body = await (await GET(request("cron-only"))).json();
    expect(fetch).toHaveBeenCalledWith("https://backend.example/api/emails/seller-insights", expect.objectContaining({ method: "POST" }));
    expect(fetch).toHaveBeenCalledWith(
      "https://backend.example/api/whatsapp/seller-store-offline",
      expect.objectContaining({ method: "POST", headers: { Authorization: "Bearer email-only" } }),
    );
    expect(body).toEqual({ sent: 1, insights: { soon: { sent: 2 } }, whatsapp: { status: "done", queued: 3 } });
    // 10 already went out and 5 are left of the day's 60.
    expect(vi.mocked(runSetupReminders).mock.calls[0]![0].dailyCap).toBe(15);
  });

  it("still sends the setup reminders when the trial batch fails", async () => {
    Object.assign(counts, { setup: 0, all: 0 });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 500 })));
    const res = await GET(request("cron-only"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: 1, insights: { error: true }, whatsapp: { error: true } });
    expect(vi.mocked(runSetupReminders).mock.calls[0]![0].dailyCap).toBe(25);
  });

  it("still sends the emails when only the WhatsApp step fails", async () => {
    Object.assign(counts, { setup: 0, all: 0 });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/seller-store-offline")) throw new Error("network down");
        return Response.json({ soon: { sent: 1 } });
      }),
    );
    const res = await GET(request("cron-only"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: 1, insights: { soon: { sent: 1 } }, whatsapp: { error: true } });
    expect(runSetupReminders).toHaveBeenCalledTimes(1);
  });
});
