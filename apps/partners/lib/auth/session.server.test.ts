import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError, AuthUnknownError } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase Auth is outside this app: only its answers are made up.
const auth = vi.hoisted(() => ({ answer: async (): Promise<unknown> => ({}) }));
vi.mock("next/cache", () => ({ io: async () => undefined }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: vi.fn() }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: () => auth.answer(), getClaims: () => auth.answer() } }) }));

import { freshUserId, sessionUserId } from "./session.server";
import { AuthUnreachable } from "./unreachable.lib";

describe.each([
  ["freshUserId", freshUserId],
  ["sessionUserId", sessionUserId],
])("%s", (_name, read) => {
  beforeEach(() => {
    auth.answer = async () => ({ data: { user: { id: "a" }, claims: { sub: "a" } }, error: null });
  });

  it("is the person of the session", async () => {
    expect(await read()).toBe("a");
  });

  it("is nobody when Supabase says the session is over", async () => {
    for (const error of [new AuthSessionMissingError(), new AuthApiError("invalid JWT", 403, "bad_jwt"), null]) {
      auth.answer = async () => ({ data: { user: null, claims: undefined }, error });
      expect(await read()).toBeNull();
    }
  });

  it("never takes an outage for a session that is over", async () => {
    for (const error of [new AuthRetryableFetchError("fetch failed", 0), new AuthApiError("Database error", 500, "unexpected_failure"), new AuthApiError("slow down", 429, "over_request_rate_limit"), new AuthUnknownError("not JSON", null)]) {
      auth.answer = async () => ({ data: { user: null, claims: undefined }, error });
      await expect(read()).rejects.toThrow(AuthUnreachable);
    }
    auth.answer = async () => Promise.reject(new TypeError("fetch failed"));
    await expect(read()).rejects.toThrow(AuthUnreachable);
  });
});
