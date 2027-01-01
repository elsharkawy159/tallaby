import { describe, expect, it } from "vitest";
import type { Partner } from "@workspace/lib/partners/server";
import type { TeamMember } from "@workspace/lib/sales/server";
import { askedPage, landingPage, nextPath, signInHref } from "./next-path.lib";
import { pageRedirect, SESSION_ENDED } from "./page-access.lib";
import { elsewhere, NOT_FOUND, partnerSide, type Page } from "./session.lib";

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
const m: TeamMember = { id: "f9de6575-0000-4000-8000-000000000002", name: "Mona", role: "specialist", status: "active", code: "TS-ABC", managerId: null, joinedOn: "2026-01-01", endedOn: null, employed: true };

const PARTNERS = {
  none: null,
  join: { ...p, termsAccepted: false },
  closed: { ...p, status: "closed", termsAccepted: false },
  suspended: { ...p, status: "suspended" },
  ready: p,
} as const satisfies Record<string, Partner | null>;

// Somebody with no record, everybody while the switch is off, and who left more than 90 days ago: `getTeamMember` answers null for all three.
const MEMBERS = {
  none: null,
  active: m,
  paused: { ...m, status: "paused" },
  ended: { ...m, status: "ended", endedOn: "2026-06-30", employed: false },
} as const satisfies Record<string, TeamMember | null>;

const SHOWN = null;

/** partner, employee, then where a partner page, /join, /team and a page under /team lead. */
const TABLE: [keyof typeof PARTNERS, keyof typeof MEMBERS, ...(string | null)[]][] = [
  ["none", "none", "/join", SHOWN, NOT_FOUND, NOT_FOUND],
  ["none", "active", "/team", "/team", SHOWN, SHOWN],
  ["none", "paused", "/team", "/team", SHOWN, "/team"],
  ["none", "ended", "/team", SHOWN, SHOWN, "/team"],
  ["join", "none", "/join", SHOWN, NOT_FOUND, NOT_FOUND],
  ["join", "active", "/team", SHOWN, SHOWN, SHOWN],
  ["join", "paused", "/team", SHOWN, SHOWN, "/team"],
  ["join", "ended", "/team", SHOWN, SHOWN, "/team"],
  ["closed", "none", "/join", SHOWN, NOT_FOUND, NOT_FOUND],
  ["closed", "active", "/team", SHOWN, SHOWN, SHOWN],
  ["closed", "paused", "/team", SHOWN, SHOWN, "/team"],
  ["closed", "ended", "/team", SHOWN, SHOWN, "/team"],
  ["suspended", "none", SHOWN, "/overview", NOT_FOUND, NOT_FOUND],
  ["suspended", "active", SHOWN, "/overview", SHOWN, SHOWN],
  ["suspended", "paused", SHOWN, "/overview", SHOWN, "/team"],
  ["suspended", "ended", SHOWN, "/overview", SHOWN, "/team"],
  ["ready", "none", SHOWN, "/overview", NOT_FOUND, NOT_FOUND],
  ["ready", "active", SHOWN, "/overview", SHOWN, SHOWN],
  ["ready", "paused", SHOWN, "/overview", SHOWN, "/team"],
  ["ready", "ended", SHOWN, "/overview", SHOWN, "/team"],
];
const PAGES: Page[] = ["partner", "join", "team_home", "team"];

describe("where each person may be", () => {
  it("has a line for every combination", () => {
    expect(new Set(TABLE.map(([partner, member]) => `${partner} ${member}`)).size).toBe(Object.keys(PARTNERS).length * Object.keys(MEMBERS).length);
  });

  it.each(TABLE)("partner %s, employee %s", (partner, member, ...expected) => {
    expect(PAGES.map((page) => elsewhere(page, { signedIn: true, partner: PARTNERS[partner], member: MEMBERS[member] }))).toEqual(expected);
  });

  it("signed out: every page leads to the sign-in page, whoever it was", () => {
    for (const page of PAGES) for (const member of Object.values(MEMBERS)) expect(elsewhere(page, { signedIn: false, partner: p, member })).toBe(SESSION_ENDED);
  });
});

const kind = (path: string): Page => (path === "/join" ? "join" : path === "/team" ? "team_home" : path.startsWith("/team/") ? "team" : "partner");

/** Follows the redirects of the proxy, then of the page, as a browser does. */
function visit(start: string, partner: keyof typeof PARTNERS, member: keyof typeof MEMBERS): string {
  let at = start;
  for (let hops = 0; hops < 5; hops++) {
    const { pathname, searchParams } = new URL(at, "https://partners.test");
    const next = pageRedirect(pathname, true, searchParams) ?? elsewhere(kind(pathname), { signedIn: true, partner: PARTNERS[partner], member: MEMBERS[member] });
    if (!next || next === NOT_FOUND) return next ?? at;
    at = next;
  }
  throw new Error(`redirect loop from ${start}`);
}

describe("following the redirects", () => {
  const PLACES = ["/", "/login", "/signup", "/join", "/overview", "/payouts", "/settings", "/team"];

  it("an employee without a partner row lands on /team, not /join", () => {
    for (const start of PLACES) for (const member of ["active", "paused"] as const) expect(visit(start, "none", member)).toBe("/team");
  });

  // Their earlier commissions wait there: the terms may have been cleared, or never accepted.
  it("an employee with an unfinished or closed partner account can open /join, and is led there from the team", () => {
    for (const partner of ["join", "closed"] as const) {
      expect(visit("/join", partner, "active")).toBe("/join");
      expect(visit("/overview", partner, "active")).toBe("/team");
      expect(partnerSide(PARTNERS[partner])?.href).toBe("/join");
    }
    expect(partnerSide(PARTNERS.join)?.label).not.toBe(partnerSide(PARTNERS.closed)?.label);
    for (const partner of ["ready", "suspended"] as const) expect(partnerSide(PARTNERS[partner])?.href).toBe("/overview");
    expect(partnerSide(null)).toBeNull();
  });

  it("a partner who isn't an employee gets a not-found page on every /team address", () => {
    for (const start of ["/team", "/team/settings"]) for (const partner of ["none", "join", "closed", "suspended", "ready"] as const) expect(visit(start, partner, "none")).toBe(NOT_FOUND);
  });

  it("one login with both reaches both", () => {
    for (const start of ["/overview", "/payouts", "/settings", "/team", "/team/settings"]) expect(visit(start, "ready", "active")).toBe(start);
  });

  it("no combination loops", () => {
    for (const start of [...PLACES, "/team/settings"]) for (const [partner, member] of TABLE) expect(() => visit(start, partner, member)).not.toThrow();
  });
});

describe("the addresses of the team", () => {
  it("may be where a sign-in leads", () => {
    for (const path of ["/team", "/team/settings"]) expect(nextPath(path)).toBe(path);
    for (const path of ["/team/x", "//team", "/team?x=1"]) expect(nextPath(path)).toBe("/overview");
  });

  it("are never named to somebody who is signed out: the sign-in page answers as for any unknown address", () => {
    for (const path of ["/team", "/team/settings", "/no-such-page"]) expect(signInHref("/login", askedPage(path))).toBe("/login");
    expect(signInHref("/login", askedPage("/payouts"))).toBe("/login?next=%2Fpayouts");
  });

  it("somebody who works here and was last in the team lands there again", () => {
    expect(landingPage(null, "team", MEMBERS.active)).toBe("/team");
    expect(landingPage(null, "team", null)).toBe("/overview");
    expect(landingPage(null, "team", MEMBERS.paused)).toBe("/overview");
    for (const side of [undefined, "partner", "https://evil.example"]) expect(landingPage(null, side, MEMBERS.active)).toBe("/overview");
    expect(landingPage("/payouts", "team", MEMBERS.active)).toBe("/payouts");
  });
});

it("a sign-in that began at an invitation leads to the team, or back to it", () => {
  expect(landingPage("/invitation", undefined, MEMBERS.paused)).toBe("/team");
  expect(landingPage("/invitation", "team", null)).toBe("/invitation");
});

it("the pages of an invitation open signed in or not", () => {
  for (const page of ["/set-password", "/invitation"]) for (const signedIn of [true, false]) expect(pageRedirect(page, signedIn)).toBeNull();
});
