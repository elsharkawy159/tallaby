import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "./same-origin.lib";

const ask = (headers: Record<string, string>) => isSameOriginRequest(new Request("https://0.0.0.0:3000/api/contact", { method: "POST", headers: { "x-forwarded-host": "talent.tallaby.com", ...headers } }));

describe("isSameOriginRequest", () => {
  it("accepts a form of this app", () => {
    expect(ask({ "sec-fetch-site": "same-origin" })).toBe(true);
    expect(ask({ origin: "https://talent.tallaby.com" })).toBe(true);
  });

  it("refuses every other site, a sister site included, and a request that doesn't say", () => {
    expect(ask({ "sec-fetch-site": "cross-site" })).toBe(false);
    expect(ask({ "sec-fetch-site": "same-site", origin: "https://talent.tallaby.com" })).toBe(false);
    expect(ask({ origin: "https://store.tallaby.com" })).toBe(false);
    expect(ask({ origin: "null" })).toBe(false);
    expect(ask({})).toBe(false);
  });
});
