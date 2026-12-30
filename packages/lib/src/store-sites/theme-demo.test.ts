import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { themeDemoSrc } from "./theme-demo-url.lib";
import {
  THEME_PASS_SECONDS,
  THEME_VISIT_SECONDS,
  isDemoBot,
  signThemePass,
  themeDemoFrame,
  themeDemoGate,
  themeDemoRequestOf,
  themeVisitCookie,
  verifyThemePass,
} from "./theme-demo.server";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";
const env = { NODE_ENV: "production", REVALIDATE_SECRET: "shared" };
const FRAME = { "user-agent": CHROME, "sec-fetch-dest": "iframe", "sec-fetch-site": "same-origin" };

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const ask = (headers: Record<string, string>, path = "/api/template-frame/alwan", over: Record<string, string | undefined> = env) =>
  themeDemoFrame(new Request(`https://themes.tallaby.com${path}`, { headers }), path.split("/")[3]!.split("?")[0]!, over);

const gate = (headers: Record<string, string>, opts: { pass?: string | null; visit?: string | null; key?: string; env?: Record<string, string | undefined> } = {}) => {
  const key = opts.key ?? "alwan";
  const url = `https://preview.tallaby.com/template-preview/${key}${opts.pass ? `?pass=${opts.pass}` : ""}`;
  return themeDemoGate({ url, headers: new Headers(headers) }, { key, locale: "ar" }, (name) => (name === themeVisitCookie(key) ? (opts.visit ?? undefined) : undefined), opts.env ?? env);
};
const answer = (result: ReturnType<typeof gate>) => (result.open ? "open" : [result.response.status, result.response.headers.get("location")]);

describe("theme passes", () => {
  it("open their own theme until they run out", () => {
    const now = Date.UTC(2026, 11, 30);
    const pass = signThemePass("pass", "alwan", { env, now });
    expect(verifyThemePass("pass", "alwan", pass, { env, now })).toBe(true);
    expect(verifyThemePass("pass", "alwan", pass, { env, now: now + (THEME_PASS_SECONDS - 1) * 1000 })).toBe(true);
    expect(verifyThemePass("pass", "alwan", pass, { env, now: now + THEME_PASS_SECONDS * 1000 })).toBe(false);
  });

  it("are good for nothing else", () => {
    const pass = signThemePass("pass", "alwan", { env })!;
    expect(verifyThemePass("pass", "vella", pass, { env })).toBe(false);
    expect(verifyThemePass("visit", "alwan", pass, { env })).toBe(false);
    expect(verifyThemePass("pass", "alwan", signThemePass("visit", "alwan", { env }), { env })).toBe(false);
    expect(verifyThemePass("pass", "alwan", pass, { env: { ...env, REVALIDATE_SECRET: "other" } })).toBe(false);
    const [expiry, sign] = pass.split(".");
    expect(verifyThemePass("pass", "alwan", `${Number(expiry) + 1}.${sign}`, { env })).toBe(false);
    for (const bad of [null, "", "x", `${expiry}.`, `${pass}x`]) expect(verifyThemePass("pass", "alwan", bad, { env })).toBe(false);
  });

  it("can't be made or checked without the secret", () => {
    const pass = signThemePass("pass", "alwan", { env });
    expect(signThemePass("pass", "alwan", { env: {} })).toBeNull();
    expect(verifyThemePass("pass", "alwan", pass, { env: {} })).toBe(false);
  });
});

describe("isDemoBot", () => {
  it.each(["GPTBot/1.2", "Mozilla/5.0 (compatible; ClaudeBot/1.0)", "Claude-User/1.0", "PerplexityBot", "ChatGPT-User/1.0", "CCBot/2.0", "HeadlessChrome/145", "curl/8.1", "python-requests/2", "node", "", null])("refuses %s", (ua) =>
    expect(isDemoBot(ua)).toBe(true),
  );
  it.each([
    CHROME,
    "Mozilla/5.0 (Linux; Android 11; CUBOT X50) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A Instagram 350.0",
  ])("lets %s through", (ua) => expect(isDemoBot(ua)).toBe(false));
});

describe("themeDemoFrame", () => {
  it("sends our page's frame to the demo with a pass that opens it", () => {
    const res = ask(FRAME, "/api/template-frame/kasr?locale=en&page=about&edition=dresses&thumb=1&home=landing");
    const to = new URL(res.headers.get("location")!);
    expect(res.status).toBe(307);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(`${to.origin}${to.pathname}`).toBe("https://preview.tallaby.com/en/template-preview/kasr/about");
    expect(Object.fromEntries(to.searchParams)).toMatchObject({ edition: "dresses", thumb: "1", home: "landing" });
    expect(verifyThemePass("pass", "kasr", to.searchParams.get("pass"), { env })).toBe(true);
  });

  it("sends a tab or a bot to the theme's page, never to the demo", () => {
    expect(ask({ ...FRAME, "sec-fetch-dest": "document", "sec-fetch-site": "none" }).headers.get("location")).toBe("https://themes.tallaby.com/themes/alwan");
    expect(ask({ "user-agent": "GPTBot/1.2" }, "/api/template-frame/alwan?locale=en").headers.get("location")).toBe("https://themes.tallaby.com/en/themes/alwan");
  });

  it("refuses other sites, scripts and bad names", () => {
    expect(ask({ ...FRAME, "sec-fetch-site": "cross-site" }).status).toBe(403);
    expect(ask({ ...FRAME, "sec-fetch-dest": "empty" }).status).toBe(403);
    expect(ask({ ...FRAME, "user-agent": "HeadlessChrome/145" }).status).toBe(403);
    expect(ask({ "user-agent": CHROME }).status).toBe(403);
    expect(ask(FRAME, "/api/template-frame/Bad_Key").status).toBe(404);
    expect(ask(FRAME, "/api/template-frame/alwan?page=a%2Fb").status).toBe(404);
  });

  it("takes our page as the referrer from a browser without Sec-Fetch headers", () => {
    const old = { "user-agent": CHROME, host: "themes.tallaby.com" };
    expect(ask({ ...old, referer: "https://themes.tallaby.com/themes/alwan" }).status).toBe(307);
    expect(ask({ ...old, referer: "https://evil.example/" }).status).toBe(403);
  });

  it("opens nothing in production without the secret, and needs no pass in development", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(ask(FRAME, undefined, { NODE_ENV: "production" }).status).toBe(503);
    expect(ask({}, undefined, { NODE_ENV: "development" }).headers.get("location")).toBe("https://preview.tallaby.com/template-preview/alwan");
  });
});

describe("themeDemoGate", () => {
  const pass = () => signThemePass("pass", "alwan", { env });
  const visit = () => signThemePass("visit", "alwan", { env });

  it("opens a frame with a pass, and swaps it for a cookie", () => {
    const result = gate({ ...FRAME, "sec-fetch-site": "same-site" }, { pass: pass() });
    if (!result.open) throw new Error("closed");
    expect(result.headers["Content-Security-Policy"]).toBe(
      "frame-ancestors https://tallaby.com https://www.tallaby.com https://themes.tallaby.com https://dashboard.tallaby.com https://admin.tallaby.com",
    );
    expect(result.headers["Cache-Control"]).toContain("no-store");
    const cookie = result.headers["Set-Cookie"]!;
    expect(cookie).toMatch(/^tallaby_theme_alwan=\d+\.[\w-]+; Path=\/; Max-Age=1800; HttpOnly; Secure; SameSite=Lax$/);
    expect(verifyThemePass("visit", "alwan", cookie.split(/[=;]/)[1], { env })).toBe(true);
    expect(THEME_VISIT_SECONDS).toBe(1800);
  });

  it("keeps the visitor's next pages and shop filters working", () => {
    expect(answer(gate(FRAME, { visit: visit() }))).toBe("open");
    expect(answer(gate({ ...FRAME, "sec-fetch-dest": "empty" }, { visit: visit() }))).toBe("open");
  });

  it("never opens in a tab, even with a pass and a cookie", () => {
    const tab = { ...FRAME, "sec-fetch-dest": "document" };
    expect(answer(gate(tab, { pass: pass(), visit: visit() }))).toEqual([307, "https://themes.tallaby.com/themes/alwan"]);
  });

  it("refuses bots, other themes' passes and scripts", () => {
    expect(answer(gate({ "user-agent": "ClaudeBot/1.0" }, { pass: pass() }))).toEqual([307, "https://themes.tallaby.com/themes/alwan"]);
    expect(answer(gate({ ...FRAME, "user-agent": "HeadlessChrome/1" }, { pass: pass() }))).toEqual([403, null]);
    expect(answer(gate(FRAME))).toEqual([403, null]);
    expect(answer(gate(FRAME, { key: "vella", pass: pass() }))).toEqual([403, null]);
    expect(answer(gate({ ...FRAME, "sec-fetch-dest": "empty" }, { pass: pass() }))).toEqual([403, null]);
    expect(answer(gate({ ...FRAME, "sec-fetch-dest": "embed" }, { pass: pass() }))).toEqual([403, null]);
  });

  it("is off in development unless asked for", () => {
    expect(answer(gate({}, { env: { NODE_ENV: "development" } }))).toBe("open");
    expect(answer(gate(FRAME, { env: { NODE_ENV: "development", TEMPLATE_PREVIEW_GUARD: "1" } }))).toEqual([403, null]);
  });
});

describe("themeDemoRequestOf", () => {
  it("finds the demo however its path is written", () => {
    expect(themeDemoRequestOf("/template-preview/alwan")).toEqual({ key: "alwan", locale: "ar" });
    expect(themeDemoRequestOf("/en/template-preview/alwan/about")).toEqual({ key: "alwan", locale: "en" });
    expect(themeDemoRequestOf("/ar/template%2Dpreview/alwan")).toEqual({ key: "alwan", locale: "ar" });
    expect(themeDemoRequestOf("//template-preview//alwan")).toEqual({ key: "alwan", locale: "ar" });
    expect(themeDemoRequestOf("/template-preview")).toEqual({ key: "", locale: "ar" });
  });
  it("leaves every other path alone", () => {
    for (const path of ["/", "/products/template-preview", "/template-previews/alwan.ar.webp", "/dev-library", "/%E0%A4%A"]) expect(themeDemoRequestOf(path)).toBeNull();
  });
});

describe("themeDemoSrc", () => {
  it("stays on the page's own host", () => {
    expect(themeDemoSrc({ locale: "ar", key: "alwan" })).toBe("/api/template-frame/alwan");
    expect(themeDemoSrc({ locale: "en", key: "kasr", page: "about", edition: "dresses", thumb: true, landing: true })).toBe(
      "/api/template-frame/kasr?locale=en&page=about&edition=dresses&home=landing&thumb=1",
    );
  });
});
