import { AuthClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The real Supabase client reads the cookie: only the network and Next's request are made up.
const request = vi.hoisted(() => ({ cookie: "" }));
const NAME = "sb-project-auth-token";
vi.mock("next/cache", () => ({ io: async () => undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [{ name: "sb-project-auth-token", value: request.cookie }], set: () => undefined }),
  headers: async () => new Headers({ host: "partners.tallaby.com" }),
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: vi.fn() }));

import { freshUserId, sessionUserId } from "./session.server";
import { AuthUnreachable } from "./unreachable.lib";
import { refreshSession } from "@/supabase/proxy";

const encode = (text: string) => Buffer.from(text).toString("base64url");
const inAnHour = Math.floor(Date.now() / 1000) + 3600;
const token = (payload: string) => [encode('{"alg":"HS256","typ":"JWT"}'), encode(payload), encode("signature")].join(".");
const session = (access_token: string) => `base64-${encode(JSON.stringify({ access_token, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: inAnHour, user: { id: "a" } }))}`;

const HEALTHY = session(token(JSON.stringify({ sub: "a", exp: inAnHour })));
const DAMAGED: [string, string][] = [
  ["isn't base64", "base64-***"],
  ["is cut off", HEALTHY.slice(0, 60)],
  ["holds a token whose payload isn't JSON", session(token("not json"))],
  ["holds a token without exp", session(token('{"sub":"a"}'))],
];

const proxy = () => refreshSession(new NextRequest("https://partners.tallaby.com/payouts", { headers: { cookie: `${NAME}=${request.cookie}` } }), NextResponse.next());
const network = vi.fn();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubGlobal("fetch", network);
  // A new client also reads the cookie on its own, for listeners, and nobody waits for that: Next logs its error and goes on.
  vi.spyOn(AuthClient.prototype, "onAuthStateChange").mockReturnValue({ data: { subscription: { id: "test", callback: () => undefined, unsubscribe: () => undefined } } });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  network.mockImplementation(async () => Response.json({ code: "bad_jwt", message: "invalid JWT" }, { status: 403 }));
});

describe.each(DAMAGED)("a cookie that %s", (_what, cookie) => {
  it("is a session that is over, not an outage", async () => {
    request.cookie = cookie;
    expect(await sessionUserId()).toBeNull();
    expect(await freshUserId()).toBeNull();
    expect(await proxy()).toBe(false);
  });
});

describe("a healthy cookie", () => {
  beforeEach(() => {
    request.cookie = HEALTHY;
  });

  it("is the person who signed in", async () => {
    network.mockImplementation(async () => Response.json({ id: "a" }));
    expect(await sessionUserId()).toBe("a");
    expect(await freshUserId()).toBe("a");
    expect(await proxy()).toBe(true);
  });

  it.each<[string, () => Promise<Response>]>([
    ["no answer", async () => Promise.reject(new TypeError("fetch failed"))],
    ["a server error", async () => new Response("Bad gateway", { status: 502 })],
    ["an answer that isn't JSON", async () => new Response("<html>")],
  ])("never reads as signed out after %s", async (_what, answer) => {
    network.mockImplementation(answer);
    await expect(sessionUserId()).rejects.toThrow(AuthUnreachable);
    await expect(freshUserId()).rejects.toThrow(AuthUnreachable);
    expect(await proxy()).toBeNull();
  });
});
