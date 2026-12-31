import { createServerClient } from "@supabase/ssr";
import { expect, it, vi } from "vitest";

// The real library in front of an Auth server that is made up: it hides some refusals of a sign-out.
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
const linked = vi.hoisted(() => vi.fn());
vi.mock("@workspace/lib/sales/server", () => ({
  linkAtSignIn: async (_id: string, _token: string, _how: string, endOtherSessions: () => Promise<void>) => {
    await endOtherSessions();
    linked();
    return { id: "m" };
  },
}));
import { linkEmployee } from "./link-employee.server";

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: "a", exp: now + 3600, session_id: "s" })}.x`;
const json = (status: number, body: object | null) => new Response(body && JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const refusal = (error_code: string) => ({ error_code, msg: "refused" });

async function signedIn(logout: number, code: string, user: number) {
  const jar = new Map<string, string>();
  const { auth } = createServerClient("https://auth.test", "anon", {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (all) => all.forEach(({ name, value }) => jar.set(name, value)) },
    global: {
      fetch: async (input) => {
        const url = String(input);
        if (url.includes("/token")) return json(200, { access_token: token, refresh_token: "r", expires_in: 3600, token_type: "bearer", user: { id: "a" } });
        if (url.includes("/logout")) return logout === 204 ? json(204, null) : json(logout, refusal(code));
        return user === 200 ? json(200, { id: "a" }) : json(user, refusal("session_not_found"));
      },
    },
  });
  await auth.signInWithPassword({ email: "mona@example.test", password: "x" });
  return auth;
}

it.each([
  [204, "", 200, null],
  // The library says nothing about these three.
  [401, "no_authorization", 401, "generic"],
  [403, "bad_jwt", 403, "generic"],
  [404, "user_not_found", 403, "generic"],
  [403, "session_not_found", 403, "generic"],
  [500, "unexpected_failure", 200, "generic"],
  [204, "", 500, "generic"],
])("sign-out answers %i %s and the session after it %i: %s", async (logout, code, user, answer) => {
  linked.mockClear();
  expect(await linkEmployee((await signedIn(logout, code, user)) as never, "a", "t", "password")).toBe(answer);
  expect(linked).toHaveBeenCalledTimes(answer ? 0 : 1);
});
