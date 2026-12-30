import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase Auth is outside this app: only its answers are made up.
const auth = vi.hoisted(() => ({ saved: null as { message: string } | null, others: null as { message: string } | null, asked: null as { message: string; status: number } | null, passwords: [] as string[] }));
vi.mock("@/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: auth.asked ? null : { id: "a" } }, error: auth.asked }),
      updateUser: async ({ password }: { password: string }) => {
        if (!auth.saved) auth.passwords.push(password);
        return { error: auth.saved };
      },
      signOut: async () => ({ error: auth.others }),
    },
  }),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

import { updatePassword } from "./auth";

describe("updatePassword", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    Object.assign(auth, { saved: null, others: null, asked: null, passwords: [] });
  });

  it("saves it and signs the other devices out", async () => {
    expect(await updatePassword("a new password")).toEqual({ error: null, othersSignedOut: true });
    expect(auth.passwords).toEqual(["a new password"]);
  });

  it("still says saved when the other devices couldn't be signed out", async () => {
    auth.others = { message: "network" };
    expect(await updatePassword("a new password")).toEqual({ error: null, othersSignedOut: false });
  });

  it("tells a session that is over from a check that failed", async () => {
    auth.asked = { message: "Session from session_id claim in JWT does not exist", status: 403 };
    expect(await updatePassword("a new password")).toEqual({ error: "signed_out" });
    auth.asked = { message: "fetch failed", status: 0 };
    expect(await updatePassword("a new password")).toEqual({ error: "unavailable" });
    expect(auth.passwords).toEqual([]);
  });

  it("says when the password itself wasn't saved", async () => {
    auth.saved = { message: "network" };
    expect(await updatePassword("a new password")).toEqual({ error: "generic" });
  });
});
