import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthUnreachable } from "@/lib/auth/unreachable.lib";

const SAVED = { method: "bank", holderName: "Mona Said", bankName: "CIB", accountNumber: "EG380019000500000000263180002" };
const now = vi.hoisted(() => ({ user: "a" as string | null, outage: false, partner: {} as object | null, key: "k1", saved: null as object | null, answer: {} as object }));
const calls = vi.hoisted(() => ({ requestPartnerPayout: vi.fn(), refresh: vi.fn(), logServerError: vi.fn() }));
vi.mock("@/lib/auth/session.server", () => ({
  sessionUserId: async () => "only the token was read",
  freshUserId: async () => {
    if (now.outage) throw new AuthUnreachable();
    return now.user;
  },
}));
vi.mock("next/cache", () => ({ refresh: calls.refresh }));
vi.mock("@workspace/db/log", () => ({ logServerError: calls.logServerError }));
vi.mock("@workspace/lib/partners/server", () => ({
  getPartner: async () => now.partner,
  getSavedDestination: async (_id: string, secret: string, key: string) => (secret && key === now.key ? now.saved : null),
  requestPartnerPayout: calls.requestPartnerPayout.mockImplementation(async () => now.answer),
}));

import { requestPayout } from "./payouts";

const active = { status: "active", termsAccepted: true };
const INPUT = { method: "vodafone_cash", holderName: "Mona Said", phone: "01012345678" } as const;
let person = 0;

describe("requestPayout", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.stubEnv("REVALIDATE_SECRET", "test-secret");
    vi.clearAllMocks();
    // A new person each time: the limit counts by partner.
    Object.assign(now, { user: `p${++person}`, outage: false, partner: active, saved: null, answer: { success: true, amount: "500.00" } });
  });

  it("asks for the partner of the session, whatever the page sends along", async () => {
    expect(await requestPayout({ ...INPUT, partnerId: "someone-else" } as typeof INPUT)).toEqual({ error: null, amount: "500.00" });
    expect(calls.requestPartnerPayout).toHaveBeenCalledExactlyOnceWith(now.user, expect.anything());
    expect(calls.refresh).toHaveBeenCalled();
  });

  it.each([
    ["signed_out", { user: null }],
    ["suspended", { partner: { ...active, status: "suspended" } }],
    ["closed", { partner: { ...active, status: "closed" } }],
    ["unavailable", { outage: true }],
  ])("answers %s and asks for nothing", async (error, state) => {
    Object.assign(now, state);
    expect(await requestPayout(INPUT)).toEqual({ error });
    expect(calls.requestPartnerPayout).not.toHaveBeenCalled();
  });

  it.each(["open_request", "below_minimum", "id_required", "id_pending", "id_rejected", "name_mismatch", "invalid_input"])("hands on %s", async (error) => {
    now.answer = { success: false, error };
    expect(await requestPayout(INPUT)).toEqual({ error });
  });

  it("tells a suspended partner from a store account that isn't active", async () => {
    now.answer = { success: false, error: "suspended" };
    expect(await requestPayout(INPUT)).toEqual({ error: "store_inactive" });
    now.partner = { ...active, status: "suspended" };
    calls.refresh.mockClear();
    expect(await requestPayout(INPUT)).toEqual({ error: "suspended" });
    // The page still offers the form: it must show the suspension instead.
    expect(calls.refresh).toHaveBeenCalledOnce();
  });

  it("pays to the saved account only when it is still the one on the page", async () => {
    now.saved = SAVED;
    const answer = await requestPayout({ saved: "k1" });
    expect(answer).toEqual({ error: null, amount: "500.00" });
    expect(calls.requestPartnerPayout).toHaveBeenCalledExactlyOnceWith(now.user, SAVED);
    expect(JSON.stringify(answer)).not.toContain(SAVED.accountNumber);

    for (const changed of [{ saved: null }, { saved: SAVED, key: "k2" }]) {
      Object.assign(now, changed);
      expect(await requestPayout({ saved: "k1" })).toEqual({ error: "saved_changed" });
    }
    expect(calls.requestPartnerPayout).toHaveBeenCalledOnce();
  });

  it("stops after five tries", async () => {
    now.answer = { success: false, error: "invalid_input" };
    for (let i = 0; i < 5; i++) expect(await requestPayout(INPUT)).toEqual({ error: "invalid_input" });
    expect(await requestPayout(INPUT)).toEqual({ error: "rate_limited" });
  });
});
