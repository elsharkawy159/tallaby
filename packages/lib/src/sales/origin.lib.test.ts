import { afterEach, describe, expect, it, vi } from "vitest";
import {
  EMPLOYEE_COOKIE,
  firstTouchFrom,
  mergeOrigins,
  ORIGIN_COOKIE_MAX_LENGTH,
  originFromCookies,
  parseSignupOrigin,
  rememberOrigin,
  SOURCE_COOKIE,
  sourceOf,
  type FirstTouch,
} from "./origin.lib";

const NOW = new Date("2026-12-31T10:00:00.000Z");
const touch = (over: Partial<FirstTouch> = {}): FirstTouch => ({ at: NOW.toISOString(), path: "/", utm: {}, ref: null, ad: null, ...over });
afterEach(() => vi.unstubAllEnvs());

describe("firstTouchFrom", () => {
  it("keeps the path, the UTM values, the referring host and the ad network, and nothing else of the address", () => {
    const url = new URL("https://tallaby.com/pricing?utm_source=Facebook&utm_medium=Paid&utm_campaign=winter&fbclid=SECRETCLICK&email=mona%40example.test&ref=AB3CDEF#x");
    const got = firstTouchFrom(url, "https://www.facebook.com/groups/secret?u=mona", NOW);
    expect(got).toEqual({ at: NOW.toISOString(), path: "/pricing", utm: { source: "Facebook", medium: "Paid", campaign: "winter" }, ref: "facebook.com", ad: "meta" });
    expect(JSON.stringify(got)).not.toMatch(/SECRETCLICK|mona|groups|AB3CDEF/);
  });

  it.each([
    ["gclid", "google"],
    ["gbraid", "google"],
    ["wbraid", "google"],
    ["ttclid", "tiktok"],
    ["fbclid", "meta"],
  ])("knows the network of %s", (param, ad) => {
    expect(firstTouchFrom(new URL(`https://tallaby.com/?${param}=x`), null, NOW).ad).toBe(ad);
    expect(firstTouchFrom(new URL(`https://tallaby.com/?${param}=`), null, NOW).ad).toBeNull();
  });

  it("takes no page of ours as the referring site, but a store's page is one", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
    const from = (referrer: string | null) => firstTouchFrom(new URL("https://tallaby.com/"), referrer, NOW).ref;
    expect(from("https://tallaby.com/pricing")).toBeNull();
    expect(from("https://docs.tallaby.com/en")).toBeNull();
    expect(from("https://faster.mytallaby.com/")).toBe("faster.mytallaby.com");
    expect(from("https://nottallaby.com/")).toBe("nottallaby.com");
    expect(from("not a url")).toBeNull();
    expect(from("javascript:alert(1)")).toBeNull();
    expect(from("android-app://com.google.android.googlequicksearchbox/")).toBe("com.google.android.googlequicksearchbox");
    expect(from(null)).toBeNull();
  });

  it("hides ids and secrets inside a path, and keeps readable names", () => {
    const path = (value: string) => firstTouchFrom(new URL(value, "https://tallaby.com"), null, NOW).path;
    expect(path("/orders/9b2f0c1e-1111-4222-8333-444455556666/pay")).toBe("/orders/:id/pay");
    expect(path("/invite/Zx81kQpL0vTr5yBn_2w-A")).toBe("/invite/:id");
    expect(path("/x/0123456789abcdef0123")).toBe("/x/:id");
    expect(path("/blog/10-ways-to-sell-online-in-2027")).toBe("/blog/10-ways-to-sell-online-in-2027");
    expect(path("/en/themes/tallaby-classic")).toBe("/en/themes/tallaby-classic");
  });

  const pathOf = (value: string) => firstTouchFrom(new URL(value, "https://tallaby.com"), null, NOW).path;

  it("never keeps a part after /invite/ or /invite/stop/, whatever it looks like", () => {
    // Letters only, small letters with dashes: neither looks like a secret.
    for (const token of ["abcdefghijkl", "ab-cd-ef-gh", "%61bc", "Zx81kQpL0vTr5yBn_2w-A", "stop"]) {
      for (const [before, after] of [["/invite/", "/invite/:id"], ["/en/invite/", "/en/invite/:id"], ["/invite/stop/", "/invite/stop/:id"], ["/en/invite/stop/", "/en/invite/stop/:id"], ["/%69nvite/stop/", "/invite/stop/:id"], ["//invite/", "//invite/:id"]] as const) {
        if (token === "stop" && !before.endsWith("stop/")) continue;
        expect(pathOf(`${before}${token}`.replace("//", "/./")), before + token).toBe(after.replace("//", "/"));
        expect(parseSignupOrigin({ src: touch({ path: `${before}${token}/more` }) }).src!.path).toBe(`${after}/:id`);
      }
    }
    expect([pathOf("/invite"), pathOf("/invite/stop"), pathOf("/invite/:id")]).toEqual(["/invite", "/invite/stop", "/invite/:id"]);
  });

  const encodeAll = (value: string) => [...new TextEncoder().encode(value)].map((byte) => `%${byte.toString(16).padStart(2, "0")}`).join("");

  it("keeps an Arabic path readable, and the same when it is read again", () => {
    for (const path of ["/category/ملابس-نسائية", "/blog/عشر-طرق-للبيع-في-2027/نصائح", "/orders/:id/pay"]) {
      expect(pathOf(path)).toBe(path);
      expect(parseSignupOrigin({ src: touch({ path }) }).src!.path).toBe(path);
    }
    const long = parseSignupOrigin({ src: touch({ path: pathOf(`/${"ملابس-".repeat(60)}`) }) }).src!.path;
    expect(long).toHaveLength(100);
    expect(long.startsWith("/ملابس-ملابس")).toBe(true);
  });

  it.each([
    ["an id", "9b2f0c1e-1111-4222-8333-444455556666"],
    ["a token", "Zx81kQpL0vTr5yBn_2w-A"],
    ["a token with other signs", "eyJhbGciOi9.eyJzdWIiOjF9+/=="],
    ["an email", "mona@example.test"],
    ["a phone number", "01012345678"],
    ["a phone number with its country", "+20 101 234-5678"],
    ["an Arabic phone number", "٠١٠١٢٣٤٥٦٧٨"],
    ["a phone number inside a name", "منى-01012345678"],
    ["a phone number split by a hidden sign", "0101\u200b2345678"],
  ])("hides %s, plain or percent-encoded", (_, secret) => {
    const plain = secret.replaceAll("/", "");
    for (const part of [plain, encodeURIComponent(secret), encodeAll(secret), encodeURIComponent(encodeAll(secret))]) {
      expect(pathOf(`/x/${part}/y`), part).toBe("/x/:id/y");
      expect(parseSignupOrigin({ src: touch({ path: `/x/${part}/y` }) }).src!.path, part).toBe("/x/:id/y");
    }
  });

  it("hides a part that can't be decoded", () => {
    expect(pathOf("/x/%E0%A4%A/y")).toBe("/x/:id/y");
    expect(pathOf("/x/%ff")).toBe("/x/:id");
  });

  it("cuts every text to 100 characters and drops control characters", () => {
    const long = "x".repeat(500);
    const got = firstTouchFrom(new URL(`https://tallaby.com/${long}?utm_source=${long}&utm_medium=a%00b%0Ac&utm_term=%20%20`), null, NOW);
    expect(got.path).toHaveLength(100);
    expect(got.utm.source).toHaveLength(100);
    expect(got.utm.medium).toBe("abc");
    expect(got.utm).not.toHaveProperty("term");
  });
});

describe("sourceOf", () => {
  it.each<[string, FirstTouch | null, string]>([
    ["nothing known", null, "unknown"],
    ["an address typed in", touch(), "direct"],
    ["a Google ad", touch({ ad: "google", ref: "google.com" }), "paid_ads"],
    ["a TikTok ad", touch({ ad: "tiktok" }), "paid_ads"],
    ["a link marked as paid", touch({ utm: { source: "facebook", medium: "Paid_Social" }, ad: "meta" }), "paid_ads"],
    ["cpc", touch({ utm: { source: "bing", medium: "cpc" } }), "paid_ads"],
    // fbclid is on every link opened from Facebook and Instagram, paid or not (as in Reports › Sales channels).
    ["a Facebook post", touch({ ad: "meta", ref: "l.facebook.com" }), "social"],
    ["only fbclid", touch({ ad: "meta" }), "social"],
    ["an Instagram bio", touch({ utm: { source: "ig", medium: "bio" } }), "social"],
    ["WhatsApp", touch({ utm: { source: "whatsapp" } }), "social"],
    ["X", touch({ ref: "t.co" }), "social"],
    ["YouTube", touch({ ref: "youtube.com" }), "social"],
    ["Google search", touch({ ref: "google.com.eg" }), "organic_search"],
    ["the Google app", touch({ ref: "com.google.android.googlequicksearchbox" }), "organic_search"],
    ["Bing", touch({ ref: "bing.com" }), "organic_search"],
    ["Google sign-in", touch({ ref: "accounts.google.com" }), "other"],
    ["Gmail", touch({ ref: "mail.google.com" }), "other"],
    ["a newsletter", touch({ utm: { source: "newsletter", medium: "email" } }), "other"],
    ["another site", touch({ ref: "example.org" }), "other"],
    ["a site that only looks like one", touch({ ref: "notfacebook.com.example.org" }), "other"],
  ])("%s", (_, given, source) => expect(sourceOf(given)).toBe(source));
});

describe("parseSignupOrigin", () => {
  const INVITE = "5a1e5000-0000-4000-8000-000000000001";

  it("keeps what it knows and drops the rest", () => {
    expect(
      parseSignupOrigin({
        emp: " e123406 ",
        invite: INVITE.toUpperCase(),
        role: "admin",
        src: { ...touch({ path: "/a?token=secret", utm: { source: "fb", gclid: "id" } as never, ref: "WWW.Facebook.com", ad: "meta" }), clickId: "x" },
      }),
    ).toEqual({ emp: "E123406", invite: INVITE, src: touch({ path: "/a", utm: { source: "fb" }, ref: "facebook.com", ad: "meta" }) });
  });

  it.each([
    ["a partner's code", { emp: "AB3CDEF" }],
    ["a code nobody can have", { emp: "E234567" }],
    ["an invite's token", { invite: "abc.def" }],
    ["a time that isn't one", { src: { ...touch(), at: "yesterday" } }],
    ["a year the database refuses", { src: { ...touch(), at: "+100000-01-01T00:00:00.000Z" } }],
    ["a list", { src: [touch()] }],
    ["text", "emp=E123406"],
    ["a number", 7],
    ["nothing", null],
    ["undefined", undefined],
  ])("drops %s", (_, raw) => expect(parseSignupOrigin(raw)).toEqual({}));

  it("never throws, whatever it reads", () => {
    const trap = new Proxy({}, { get: () => { throw new Error("no"); } });
    expect(parseSignupOrigin(trap)).toEqual({});
    expect(parseSignupOrigin({ src: { ...touch(), utm: trap } })).toEqual({});
  });

  it("holds only what jsonb takes: no zero byte and no half character, at the cut either", () => {
    const parsed = parseSignupOrigin({ src: { ...touch(), path: "/a\u0000\ud800", utm: { source: "a\u0000b\ud800c", campaign: `${"x".repeat(99)}\u{20000}\u{20001}` } } });
    expect(parsed.src!.utm.source).toBe("abc");
    const json = JSON.stringify(parsed);
    expect(json).not.toMatch(/\\u0000|\\ud[89a-f]/i);
    expect(parsed.src!.utm.campaign!.length).toBeLessThanOrEqual(100);
  });

  it("answers the same when it reads its own answer", () => {
    const once = parseSignupOrigin({ emp: "E123406", src: firstTouchFrom(new URL("https://tallaby.com/en?utm_source=طلبي&ttclid=1"), "https://t.co/x", NOW) });
    expect(once.src).toBeDefined();
    expect(parseSignupOrigin(once)).toEqual(once);
  });
});

describe("rememberOrigin", () => {
  const CODE = "E123406";
  type Set = [name: string, value: string, options: Record<string, unknown>];
  function visit(url: string, { method = "GET", headers = {}, cookies = {} }: { method?: string; headers?: Record<string, string>; cookies?: Record<string, string> } = {}) {
    const set: Set[] = [];
    rememberOrigin(
      { method, nextUrl: new URL(url), headers: new Headers({ "sec-fetch-dest": "document", ...headers }), cookies: { get: (name) => (name in cookies ? { value: cookies[name]! } : undefined) } },
      { cookies: { set: (...args: Set) => void set.push(args) } },
      NOW,
    );
    return Object.fromEntries(set.map(([name, value, options]) => [name, { value, options }]));
  }

  it("saves the first touch, and an employee's code when the link has one", () => {
    const got = visit(`https://tallaby.com/?ref=${CODE.toLowerCase()}&utm_source=fb`, { headers: { referer: "https://facebook.com/" } });
    expect(got[EMPLOYEE_COOKIE]!.value).toBe(CODE);
    expect(JSON.parse(got[SOURCE_COOKIE]!.value)).toEqual(touch({ utm: { source: "fb" }, ref: "facebook.com" }));
  });

  it("uses the options of tallaby_ref: 60 days, http only, lax, shared through REFERRAL_COOKIE_DOMAIN", () => {
    expect(visit(`https://tallaby.com/?ref=${CODE}`)[EMPLOYEE_COOKIE]!.options).toEqual({ path: "/", maxAge: 5_184_000, sameSite: "lax", httpOnly: true, secure: false });
    vi.stubEnv("REFERRAL_COOKIE_DOMAIN", ".tallaby.com");
    const shared = visit(`https://tallaby.com/?ref=${CODE}`);
    for (const name of [SOURCE_COOKIE, EMPLOYEE_COOKIE]) expect(shared[name]!.options).toMatchObject({ domain: ".tallaby.com", secure: true });
  });

  it("the first valid value wins; a broken one is replaced", () => {
    const first = JSON.stringify(touch({ path: "/first" }));
    expect(visit("https://tallaby.com/?ref=E000001", { cookies: { [SOURCE_COOKIE]: first, [EMPLOYEE_COOKIE]: CODE } })).toEqual({});
    expect(Object.keys(visit("https://tallaby.com/?ref=E000001", { cookies: { [SOURCE_COOKIE]: "{broken", [EMPLOYEE_COOKIE]: "AB3CDEF" } })).sort()).toEqual([EMPLOYEE_COOKIE, SOURCE_COOKIE]);
  });

  it("leaves a partner's link to tallaby_ref", () => {
    expect(visit("https://tallaby.com/?ref=AB3CDEF")).not.toHaveProperty(EMPLOYEE_COOKIE);
  });

  it.each<[string, Parameters<typeof visit>[1]]>([
    ["a moved page inside the site", { headers: { "sec-fetch-dest": "empty" } }],
    ["a frame", { headers: { "sec-fetch-dest": "iframe" } }],
    ["a prefetch", { headers: { "sec-purpose": "prefetch;prerender" } }],
    ["an old prefetch", { headers: { purpose: "prefetch" } }],
    ["a form", { method: "POST" }],
    ["a check without the page", { method: "HEAD" }],
    ["an old client that asks for data", { headers: { "sec-fetch-dest": "", accept: "*/*" } }],
  ])("saves nothing for %s", (_, request) => expect(visit(`https://tallaby.com/?ref=${CODE}`, request)).toEqual({}));

  it("counts a page load of an old browser, which sends no sec-fetch-dest", () => {
    expect(visit("https://tallaby.com/", { headers: { "sec-fetch-dest": "", accept: "text/html,application/xhtml+xml" } })).toHaveProperty(SOURCE_COOKIE);
  });

  it("never breaks a page", () => {
    const broken = { method: "GET", nextUrl: new URL("https://tallaby.com/"), headers: new Headers({ "sec-fetch-dest": "document" }), cookies: { get: () => { throw new Error("no"); } } };
    expect(() => rememberOrigin(broken, { cookies: { set: () => {} } })).not.toThrow();
  });

  it("stays small, also with long Arabic values, by dropping the least useful first", () => {
    const ar = encodeURIComponent("ع".repeat(100));
    const { value } = visit(`https://tallaby.com/?utm_source=${ar}&utm_medium=${ar}&utm_campaign=${ar}&utm_content=${ar}&utm_term=${ar}`)[SOURCE_COOKIE]!;
    expect(encodeURIComponent(value).length).toBeLessThanOrEqual(ORIGIN_COOKIE_MAX_LENGTH);
    expect(Object.keys(JSON.parse(value).utm)).toContain("source");
    expect(JSON.parse(value).utm).not.toHaveProperty("term");
  });

  it.each(["ع", "店"])("stays small with a long path of %s too, and is read back", (letter) => {
    const text = encodeURIComponent(letter.repeat(100));
    const headers = { referer: `https://${"a".repeat(60)}.${"b".repeat(30)}.com/` };
    const { value } = visit(`https://tallaby.com/${text}?utm_source=${text}&utm_medium=${text}`, { headers })[SOURCE_COOKIE]!;
    expect(encodeURIComponent(value).length).toBeLessThanOrEqual(ORIGIN_COOKIE_MAX_LENGTH);
    expect(originFromCookies((name) => (name === SOURCE_COOKIE ? value : undefined)).src).toEqual(JSON.parse(value));
  });
});

describe("what a sign-up carries", () => {
  it("reads both cookies, checked again", () => {
    const jar: Record<string, string> = { [EMPLOYEE_COOKIE]: "E123406", [SOURCE_COOKIE]: JSON.stringify(touch({ path: "/first" })) };
    expect(originFromCookies((name) => jar[name])).toEqual({ emp: "E123406", src: touch({ path: "/first" }) });
    expect(originFromCookies((name) => ({ [EMPLOYEE_COOKIE]: "x", [SOURCE_COOKIE]: "{" })[name])).toEqual({});
    expect(originFromCookies(() => undefined)).toEqual({});
  });

  it("the value saved first stays, each on its own", () => {
    const saved = { src: touch({ path: "/first" }) };
    const now = { emp: "E123406", src: touch({ path: "/later" }) };
    expect(mergeOrigins(saved, now)).toEqual({ emp: "E123406", src: touch({ path: "/first" }) });
    expect(mergeOrigins({ emp: "bad" }, now)).toEqual(now);
    expect(mergeOrigins(undefined, null)).toEqual({});
  });
});
