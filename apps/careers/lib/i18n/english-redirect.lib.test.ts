import { describe, expect, it } from "vitest";
import { englishRedirect } from "./english-redirect.lib";

const visit = (pathname: string, change: { method?: string; locale?: string; headers?: Record<string, string>; search?: string } = {}) =>
  englishRedirect({ method: change.method ?? "GET", pathname, search: change.search ?? "", headers: new Headers(change.headers), locale: change.locale ?? "en" });

describe("englishRedirect", () => {
  it("opens the English page for someone who chose English", () => {
    expect(visit("/")).toBe("/en");
    expect(visit("/payouts", { search: "?a=1" })).toBe("/en/payouts?a=1");
  });

  it("leaves everyone and everything else alone", () => {
    expect(visit("/payouts", { locale: "ar" })).toBeNull();
    expect(visit("/en/payouts")).toBeNull();
    expect(visit("/ar/payouts")).toBeNull();
    expect(visit("/payouts", { method: "POST" })).toBeNull();
    expect(visit("/payouts", { headers: { "next-action": "x" } })).toBeNull();
    expect(visit("/payouts", { headers: { rsc: "1" } })).toBeNull();
    expect(visit("/payouts", { headers: { "sec-fetch-dest": "empty" } })).toBeNull();
  });
});
