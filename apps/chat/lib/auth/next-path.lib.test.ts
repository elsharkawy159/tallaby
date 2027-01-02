import { expect, it } from "vitest";
import { nextPath, signInHref, startWith } from "./next-path.lib";
import { pageRedirect } from "./page-access.lib";

const ID = "0d9f1c52-7c3e-4b7e-9a35-0a4f6a1b2c3d";

it("leads only to our own pages", () => {
  for (const page of ["/start/new", "/reset-password", `/start/${ID}`, `/start/${ID}/look`, `/start/${ID}/install`, "/plan", `/sites/${ID}`, `/sites/${ID}/chats/${ID}`]) expect(nextPath(page)).toBe(page);
  for (const bad of ["https://evil.com", "//evil.com", "/start//evil.com", `/start/${ID}/other`, "/start/../admin", "/api/x", "/plan?payment=x", "/plan/../x", `/sites/${ID}/x`, "/\\evil.com", null, 5]) expect(nextPath(bad)).toBe("/start/new");
});

it("keeps the store's link through signing up, and nothing else", () => {
  expect(nextPath("/start?site=https%3A%2F%2Fshop.com%2Fa&x=1")).toBe(startWith("shop.com"));
  expect(nextPath("/start?site=javascript:alert(1)")).toBe("/start/new");
  // Emails sent before /start became the landing page.
  expect(nextPath("/start")).toBe("/start/new");
  expect(nextPath("/start/new?site=shop.com")).toBe(startWith("shop.com"));
  expect(signInHref("/signup", startWith("shop.com"))).toBe("/signup?next=%2Fstart%2Fnew%3Fsite%3Dshop.com");
});

it("comes back from the payment page to its result", () => {
  expect(nextPath(`/plan?payment=${ID}&success=true&hmac=abc`)).toBe(`/plan?payment=${ID}`);
});

it("sends people to sign in, and back", () => {
  const go = (path: string, signedIn: boolean, query = "") => pageRedirect(path, signedIn, new URLSearchParams(query));
  expect(go("/", false)).toBeNull();
  // The landing page shows to everyone.
  expect(go("/start", false)).toBeNull();
  expect(go("/start", false, "site=shop.com")).toBeNull();
  expect(go("/start", true)).toBeNull();
  expect(go("/start", true, "notice=ended")).toBeNull();
  expect(go("/start/new", false)).toBe("/login");
  expect(go("/start/new", false, "site=shop.com")).toBe("/signup?next=%2Fstart%2Fnew%3Fsite%3Dshop.com");
  expect(go(`/start/${ID}/look`, false)).toBe(`/login?next=${encodeURIComponent(`/start/${ID}/look`)}`);
  expect(go("/", true)).toBe("/start/new");
  expect(go("/login", true, `next=/start/${ID}`)).toBe(`/start/${ID}`);
  expect(go("/login", true, "notice=ended")).toBeNull();
  expect(go(`/start/${ID}`, true)).toBeNull();
});
