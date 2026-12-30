import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthUnreachable } from "@/lib/auth/unreachable.lib";

const CODE = "123456";
const SHOWN = { lost: 30_000, open: 50_000 };
const now = vi.hoisted(() => ({
  user: "a" as string | null,
  outage: false,
  partner: {} as object | null,
  made: {} as object | string | null,
  sent: true,
  closed: {} as object,
  closing: {} as object,
}));
const calls = vi.hoisted(() => ({ createCloseCode: vi.fn(), closePartner: vi.fn(), send: vi.fn(), signOut: vi.fn(), redirect: vi.fn(), logServerError: vi.fn() }));
vi.mock("@/lib/auth/session.server", () => ({
  sessionUserId: async () => "only the token was read",
  freshUserId: async () => {
    if (now.outage) throw new AuthUnreachable();
    return now.user;
  },
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/i18n/navigation", () => ({ redirect: calls.redirect }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: { signOut: calls.signOut } }) }));
vi.mock("@workspace/db/log", () => ({ logServerError: calls.logServerError }));
vi.mock("@workspace/lib/orders", () => ({ sendPartnerCloseCodeEmail: calls.send.mockImplementation(async () => ({ success: now.sent })) }));
vi.mock("@workspace/lib/partners/server", () => ({
  getPartner: async () => now.partner,
  getClosing: async () => now.closing,
  createCloseCode: calls.createCloseCode.mockImplementation(async () => now.made),
  closePartner: calls.closePartner.mockImplementation(async () => now.closed),
}));

import { closeAccount, sendCloseCode } from "./close";

const active = { status: "active", termsAccepted: true };
let person = 0;

beforeEach(() => {
  vi.stubEnv("REDIS_CACHE_URL", "");
  vi.stubEnv("REVALIDATE_SECRET", "test-secret");
  vi.clearAllMocks();
  calls.signOut.mockResolvedValue({ error: null });
  Object.assign(now, {
    user: `p${++person}`,
    outage: false,
    partner: active,
    made: { id: "code-id", code: CODE },
    sent: true,
    closed: { success: true },
    closing: { lost: 30_000, open: 50_000, hasStore: false },
  });
});

const STOPS: [string, object][] = [
  ["signed_out", { user: null }],
  ["closed", { partner: { ...active, status: "closed" } }],
  ["unavailable", { outage: true }],
];

describe("sendCloseCode", () => {
  it("emails the code and answers with today's amounts, never with the code", async () => {
    const answer = await sendCloseCode();
    expect(answer).toEqual({ error: null, lost: 30_000, open: 50_000 });
    expect(calls.createCloseCode).toHaveBeenCalledWith(now.user, "test-secret");
    expect(calls.send).toHaveBeenCalledWith({ codeId: "code-id", code: CODE, locale: "en" });
  });

  it.each(STOPS)("answers %s and makes no code", async (error, state) => {
    Object.assign(now, state);
    expect(await sendCloseCode()).toEqual({ error });
    expect(calls.createCloseCode).not.toHaveBeenCalled();
  });

  it("says when too many were asked for, and when the email didn't go out", async () => {
    now.made = "rate_limited";
    expect(await sendCloseCode()).toEqual({ error: "codes_limit" });
    expect(calls.send).not.toHaveBeenCalled();
    Object.assign(now, { made: { id: "code-id", code: CODE }, sent: false });
    expect(await sendCloseCode()).toEqual({ error: "code_not_sent" });
    expect(JSON.stringify(calls.logServerError.mock.calls)).not.toContain(CODE);
  });
});

describe("closeAccount", () => {
  it("signs out someone who has no store", async () => {
    await closeAccount(CODE, SHOWN);
    expect(calls.closePartner).toHaveBeenCalledWith(now.user, CODE, "test-secret", SHOWN);
    expect(calls.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(calls.redirect).toHaveBeenCalledWith({ href: "/login?notice=closed", locale: "en" });
  });

  it("leaves a seller signed in to their store", async () => {
    now.closing = { lost: 0, open: 0, hasStore: true };
    await closeAccount(CODE, SHOWN);
    expect(calls.signOut).not.toHaveBeenCalled();
    expect(calls.redirect).toHaveBeenCalledWith({ href: "/join", locale: "en" });
  });

  it("closes the account of a suspended partner too", async () => {
    now.partner = { ...active, status: "suspended" };
    await closeAccount(CODE, SHOWN);
    expect(calls.closePartner).toHaveBeenCalled();
  });

  it("goes on when only the signing out failed", async () => {
    calls.signOut.mockRejectedValue(new Error("network"));
    await closeAccount(CODE, SHOWN);
    expect(calls.redirect).toHaveBeenCalled();
  });

  it.each(["wrong_code", "no_code"])("says %s and leaves them signed in", async (error) => {
    now.closed = { success: false, error };
    expect(await closeAccount(CODE, SHOWN)).toEqual({ error });
    expect(calls.signOut).not.toHaveBeenCalled();
    expect(calls.redirect).not.toHaveBeenCalled();
  });

  it.each(STOPS)("answers %s and closes nothing", async (error, state) => {
    Object.assign(now, state);
    expect(await closeAccount(CODE, SHOWN)).toEqual({ error });
    expect(calls.closePartner).not.toHaveBeenCalled();
  });

  it("asks again when the amounts changed, with the new ones", async () => {
    now.closed = { success: false, error: "amount_changed", lost: 80_000, open: 0 };
    expect(await closeAccount(CODE, SHOWN)).toEqual({ error: "amount_changed", lost: 80_000, open: 0 });
    expect(calls.signOut).not.toHaveBeenCalled();
    expect(calls.redirect).not.toHaveBeenCalled();
  });

  it("leaves room for every try of the three codes an hour", async () => {
    now.closed = { success: false, error: "wrong_code" };
    for (let i = 0; i < 20; i++) expect(await closeAccount(CODE, SHOWN)).toEqual({ error: "wrong_code" });
    expect(await closeAccount(CODE, SHOWN)).toEqual({ error: "rate_limited" });
  });
});

it("neither makes nor takes a code without a secret to hash it with", async () => {
  vi.stubEnv("REVALIDATE_SECRET", "");
  expect(await sendCloseCode()).toEqual({ error: "code_not_sent" });
  expect(await closeAccount(CODE, SHOWN)).toEqual({ error: "generic" });
  expect(calls.createCloseCode).not.toHaveBeenCalled();
  expect(calls.closePartner).not.toHaveBeenCalled();
});
