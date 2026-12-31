import { createHash, randomBytes } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

/** "Don't email me again" (ROADMAP.md F-202d, 0252). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const visitor = vi.hoisted(() => ({ ip: "203.0.113.1" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "cf-connecting-ip": visitor.ip, "x-forwarded-for": visitor.ip }) }));

describe.skipIf(!TEST_DATABASE_URL)("the way out of invites (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let route: typeof import("@/app/api/invite/stop/[token]/route");
  let action: typeof import("@/components/marketing/invite/stop.server");
  const hash = (text: string) => createHash("sha256").update(text).digest("hex");
  const token = randomBytes(32).toString("base64url");
  const emailHash = hash(`shop-${token}@example.test`);
  const printed: unknown[][] = [];
  const saved = async () => (await d.db.select().from(d.merchantInviteOptOuts).where(d.eq(d.merchantInviteOptOuts.emailHash, emailHash))).length;
  const call = (method: "GET" | "POST", value = token) => {
    const request = new Request(`https://www.tallaby.com/api/invite/stop/${value}`, { method, headers: { "cf-connecting-ip": visitor.ip, "x-forwarded-for": visitor.ip } }) as NextRequest;
    return route[method](request, { params: Promise.resolve({ token: value }) });
  };

  beforeAll(async () => {
    d = await import("@workspace/db");
    route = await import("@/app/api/invite/stop/[token]/route");
    action = await import("@/components/marketing/invite/stop.server");
    await d.db.insert(d.merchantInviteStopLinks).values({ tokenHash: hash(token), emailHash });
    for (const method of ["log", "info", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 60_000);
  let visits = 0;
  beforeEach(() => void (visitor.ip = `203.0.113.${++visits}`));
  afterEach(() => d.db.delete(d.merchantInviteOptOuts).where(d.eq(d.merchantInviteOptOuts.emailHash, emailHash)));
  afterAll(async () => {
    vi.restoreAllMocks();
    expect(inspect(printed, { depth: 10 })).not.toContain(token);
    await d.db.delete(d.merchantInviteStopLinks).where(d.eq(d.merchantInviteStopLinks.emailHash, emailHash));
  });

  it("the button saves it, and says the same the second time", async () => {
    expect([await action.stopInviteEmails(token), await action.stopInviteEmails(token)]).toEqual(["done", "done"]);
    expect(await saved()).toBe(1);
  });

  it("the mail app's own button saves it too", async () => {
    const answer = await call("POST");
    expect([answer.status, answer.headers.get("cache-control"), await answer.text()]).toEqual([200, "private, no-store", ""]);
    expect((await call("POST")).status).toBe(200);
    expect(await saved()).toBe(1);
  });

  it("opening that address changes nothing: it leads to the page", async () => {
    const answer = await call("GET");
    expect([answer.status, answer.headers.get("location")]).toEqual([303, `/invite/stop/${token}`]);
    expect(await saved()).toBe(0);
  });

  it("a wrong link is one word, whatever is wrong with it", async () => {
    const other = randomBytes(32).toString("base64url");
    for (const wrong of ["", "x", other, `${token}x`, null, { token }]) expect(await action.stopInviteEmails(wrong as string)).toBe("invalid");
    expect((await call("POST", other)).status).toBe(404);
    // Never a way to another site.
    expect((await call("GET", "//evil.example")).headers.get("location")).toBe("/");
  });

  it("stops who tries many links, by the page and the address together", async () => {
    const answers: string[] = [];
    for (let tries = 0; tries < 30; tries++) {
      answers.push(await action.stopInviteEmails("x"));
      answers.push(String((await call("POST", "x")).status));
    }
    expect(new Set(answers)).toEqual(new Set(["invalid", "404"]));
    expect(await action.stopInviteEmails(token)).toBe("busy");
    expect((await call("POST")).status).toBe(429);
    expect(await saved()).toBe(0);
  });
});
