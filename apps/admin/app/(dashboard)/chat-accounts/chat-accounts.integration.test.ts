import { randomUUID } from "node:crypto";
import * as React from "react";
import { renderToReadableStream } from "react-dom/server.edge";
import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";

/**
 * Admin › AI › Tallaby Chat against a real Postgres (F-206f): what each tab shows, and that the
 * page and every action answer only an admin who can manage users. Only the session and Next's own
 * parts are stubbed. Skipped without TEST_DATABASE_URL.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ id: "", role: "admin" }));
vi.mock("@/supabase/server", () => ({
  createClient: async () => {
    const profile = { select: () => profile, eq: () => profile, single: async () => ({ data: { ...session, isVerified: true }, error: null }) };
    return { auth: { getUser: async () => ({ data: { user: { id: session.id } }, error: null }) }, from: () => profile };
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, updateTag: () => {}, unstable_cache: (fn: unknown) => fn }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {}, push: () => {}, replace: () => {} }), usePathname: () => "/chat-accounts", useSearchParams: () => new URLSearchParams(), redirect: () => {} }));

describe.skipIf(!TEST_DATABASE_URL)("Admin › Tallaby Chat (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let Page: typeof import("./page").default;
  let actions: typeof import("./chat-accounts.server");
  const [admin, person, accountId, siteId] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const host = `q${siteId.slice(0, 12)}.com`;
  const email = `qa-${person}@example.test`;

  const text = async (params: Record<string, string>) => {
    const stream = await renderToReadableStream(React.createElement(Page, { searchParams: Promise.resolve(params) }), { onError: (error) => void errors.push(error) });
    await stream.allReady;
    return (await new Response(stream).text()).replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  };
  const errors: unknown[] = [];

  beforeAll(async () => {
    // The tests' compiler turns JSX into React.createElement.
    vi.stubGlobal("React", React);
    d = await import("@workspace/db");
    Page = (await import("./page")).default;
    actions = await import("./chat-accounts.server");
    const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
    await d.db.insert(d.users).values([
      { id: admin, email: `qa-${admin}@example.test`, fullName: "QA admin", role: "admin", isVerified: true },
      { id: person, email, fullName: "QA person" },
    ]);
    await d.db.insert(d.chatAccounts).values({ id: accountId, userId: person, plan: "grow", paidFrom: at(-1).slice(0, 10), paidUntil: at(29), credit: "12.00" });
    await d.db.insert(d.chatSites).values({ id: siteId, accountId, website: `https://${host}`, host, publicKey: randomUUID() });
    await d.db.insert(d.chatSiteReads).values({ siteId, accountId, state: "stopped", reason: "sitemap_off", endedAt: at(0) });
    await d.db.insert(d.chatPayments).values({ accountId, item: "start", price: "299.00", amount: "299.00", state: "failed", problem: "wrong_amount", paymobOrder: "77881" });
    Object.assign(session, { id: admin, role: "admin" });
  }, 60_000);
  afterAll(async () => {
    vi.unstubAllGlobals();
    const { db, eq, chatPayments, users, inArray } = d;
    await db.delete(chatPayments).where(eq(chatPayments.paymobOrder, "77881"));
    // The audit rows stay: nothing may delete them.
    await db.delete(users).where(inArray(users.id, [admin, person]));
  });

  it("shows accounts, failed readings and payments to check", async () => {
    const accounts = await text({ q: host });
    for (const part of [email, host, "Grow", "credit", "Its site map is off", "End plan", "Close account", "AI cost, 30 days"]) expect(accounts).toContain(part);
    expect(await text({ tab: "readings" })).toMatch(new RegExp(`${host}.*Its site map is off.*Knows nothing`));
    expect(await text({ tab: "problems" })).toMatch(/Nothing was given: refund it in Paymob.*order 77881/);
    expect(await text({ q: "no such website" })).toContain("No account matches.");
    expect(errors).toEqual([]);
  });

  it("shows and does nothing without the permission", async () => {
    onTestFinished(() => void (session.role = "admin"));
    session.role = "moderator";
    expect(await text({ q: host })).not.toContain(email);
    const input = { accountId, reason: "a test" };
    for (const result of [await actions.closeChatAccountAction(input), await actions.endChatPlanAction(input), await actions.setOutsideChatAction(false)]) expect(result).toMatchObject({ success: false });
  });

  it("ends a plan, then closes the account, with a reason", async () => {
    expect(await actions.endChatPlanAction({ accountId, reason: " " })).toMatchObject({ success: false });
    expect(await actions.endChatPlanAction({ accountId, reason: "asked by email" })).toMatchObject({ success: true });
    expect(await text({ q: host })).toContain("Ended");
    expect(await actions.closeChatAccountAction({ accountId, reason: "asked by email" })).toMatchObject({ success: true });
    expect(await text({ q: host })).toContain("No account matches.");
  });
});
