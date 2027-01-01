import { describe, expect, it } from "vitest";
import type { Partner } from "@workspace/lib/partners/server";
import { signInHref } from "./next-path.lib";
import { pageRedirect } from "./page-access.lib";
import { entryFor, joinPageRedirect, partnerPageRedirect, type Entry } from "./session.lib";

const p: Partner = {
  id: "f9de6575-0000-4000-8000-000000000001",
  name: "Mona",
  phone: "01012345678",
  locale: "ar",
  status: "active",
  statusReason: null,
  code: "K7Q2XNP",
  terms: { percent: 20, months: 12 }, termsAccepted: true,
  needsDetails: false,
  emailMerchants: true,
  emailPayouts: true,
  whatsappPromptSeen: false,
};

describe("entryFor", () => {
  it.each([
    ["nobody signed in", null, false, "signed_out"],
    ["a partner whose session ended", p, false, "signed_out"],
    ["a seller with no partner row", null, true, "join"],
    ["terms not accepted", { ...p, termsAccepted: false }, true, "join"],
    ["suspended, terms not accepted", { ...p, status: "suspended", termsAccepted: false }, true, "join"],
    ["closed", { ...p, status: "closed", termsAccepted: false }, true, "closed"],
    ["closed, terms still on the row", { ...p, status: "closed" }, true, "closed"],
    ["suspended", { ...p, status: "suspended" }, true, "ready"],
    ["a partner", p, true, "ready"],
  ] as const)("%s", (_, partner, signedIn, entry) => {
    expect(entryFor(partner, signedIn)).toBe(entry);
  });
});

/** Follows the redirects of the proxy, then of the page, as a browser does. `inPage` is what the page reads when it differs. */
function visit(start: string, signedIn: boolean, entry: Entry): string {
  let at = start;
  for (let hops = 0; hops < 5; hops++) {
    const { pathname, searchParams } = new URL(at, "https://partners.test");
    const next = pageRedirect(pathname, signedIn, searchParams) ?? (pathname === "/join" ? joinPageRedirect(entry) : ["/", "/login", "/signup", "/forgot-password"].includes(pathname) ? null : partnerPageRedirect(entry));
    if (!next) return at;
    at = next;
  }
  throw new Error(`redirect loop from ${start}`);
}

describe("the proxy and the pages agree", () => {
  const STARTS = ["/", "/login", "/signup", "/join", "/overview", "/merchants", "/commissions", "/payouts", "/settings"];

  it.each(STARTS)("from %s, each person ends on the page that says what to do", (start) => {
    expect(visit(start, true, "join")).toBe("/join");
    expect(visit(start, true, "closed")).toBe("/join");
    expect(visit(start, true, "ready")).toBe(["/", "/login", "/signup", "/join"].includes(start) ? "/overview" : start);
    expect(visit(start, false, "signed_out")).toBe(["/", "/signup"].includes(start) ? start : "/login");
  });

  it("a session the proxy still accepts and the page doesn't ends on the sign-in page, not in a loop", () => {
    for (const start of STARTS) expect(visit(start, true, "signed_out")).toBe("/login?notice=ended");
  });

  it("from there they can still make an account or reset the password", () => {
    for (const page of ["/signup", "/forgot-password"] as const) {
      const link = signInHref(page, null, true);
      expect(visit(link, true, "signed_out")).toBe(link);
      expect(visit(signInHref("/login", "/payouts", true), true, "signed_out")).toBe("/login?next=%2Fpayouts&notice=ended");
    }
    expect(visit("/?notice=ended", true, "signed_out")).toBe("/login?notice=ended");
    expect(visit("/overview?notice=ended", true, "signed_out")).toBe("/login?notice=ended");
  });
});
