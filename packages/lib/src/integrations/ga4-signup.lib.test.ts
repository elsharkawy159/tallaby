import { describe, expect, it } from "vitest";
import { TALLABY_GA4_ID, trackTallabyGa4Signup, type Ga4Window } from "./ga4-signup.lib";

function fakeWindow(hostname: string, { cookie = "_ga=GA1.1.1.1; NEXT_LOCALE=ar", framed = false } = {}) {
  const scripts: Array<{ src: string }> = [];
  const store = new Map<string, string>();
  const win: Ga4Window = {
    self: {},
    top: {},
    location: { hostname, origin: `https://${hostname}`, pathname: "/signup/ready" },
    localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => void store.set(key, value) },
    document: {
      cookie,
      createElement: () => ({ async: false, src: "" }),
      head: { appendChild: (node) => scripts.push(node as { src: string }) },
    },
  };
  if (!framed) win.top = win.self;
  const events = () => (win.dataLayer ?? []).map((args) => Array.from(args as ArrayLike<unknown>));
  return { win, scripts, events };
}

describe("trackTallabyGa4Signup", () => {
  it("loads the tag without a page view and sends sign_up once per account", () => {
    const { win, scripts, events } = fakeWindow("dashboard.tallaby.com");
    expect(trackTallabyGa4Signup("signup_u1", "google", win)).toBe(true);
    expect(trackTallabyGa4Signup("signup_u1", "google", win)).toBe(false);
    expect(scripts.map((s) => s.src)).toEqual([`https://www.googletagmanager.com/gtag/js?id=${TALLABY_GA4_ID}`]);
    expect(events().slice(1)).toEqual([
      ["config", TALLABY_GA4_ID, { send_page_view: false }],
      ["event", "sign_up", { method: "google", send_to: TALLABY_GA4_ID, page_location: "https://dashboard.tallaby.com/signup/ready" }],
    ]);
    // gtag.js ignores plain arrays in the queue.
    expect(Array.isArray(win.dataLayer![0])).toBe(false);
  });

  it("uses the tag already on the page (tallaby.com's sign-up dialog)", () => {
    const { win, scripts } = fakeWindow("www.tallaby.com");
    const calls: unknown[][] = [];
    win.gtag = (...args) => void calls.push(args);
    expect(trackTallabyGa4Signup("signup_u2", "email", win)).toBe(true);
    expect(scripts).toHaveLength(0);
    expect(calls.map((c) => c[1])).toEqual(["sign_up"]);
  });

  it.each([
    ["no Google cookie (declined, or never on the public site)", fakeWindow("dashboard.tallaby.com", { cookie: "NEXT_LOCALE=ar; x_ga=1; _ga_ET1FTMXB9X=1" })],
    ["localhost", fakeWindow("localhost")],
    ["a seller's store", fakeWindow("qavero.tallaby.com")],
    ["a frame", fakeWindow("dashboard.tallaby.com", { framed: true })],
  ])("sends nothing with %s", (_why, { win, scripts }) => {
    expect(trackTallabyGa4Signup("signup_u3", "email", win)).toBe(false);
    expect(win.dataLayer).toBeUndefined();
    expect(scripts).toHaveLength(0);
  });

  it("does nothing on the server", () => expect(trackTallabyGa4Signup("signup_u4", "email", null)).toBe(false));
});
