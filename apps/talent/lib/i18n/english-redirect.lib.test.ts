import { describe, expect, it } from "vitest";
import { englishRedirect } from "./english-redirect.lib";

const visit = (pathname: string, change: { method?: string; locale?: string; headers?: Record<string, string>; search?: string } = {}) =>
  englishRedirect({ method: change.method ?? "GET", pathname, search: change.search ?? "", headers: new Headers(change.headers), locale: change.locale ?? "en" });

describe("englishRedirect", () => {
  it("opens the English page for someone who chose English", () => {
    expect(visit("/")).toBe("/en");
    expect(visit("/services", { search: "?a=1" })).toBe("/en/services?a=1");
  });

  it("leaves everyone and everything else alone", () => {
    expect(visit("/services", { locale: "ar" })).toBeNull();
    expect(visit("/en/services")).toBeNull();
    expect(visit("/ar/services")).toBeNull();
    expect(visit("/services", { method: "POST" })).toBeNull();
    expect(visit("/services", { headers: { "next-action": "x" } })).toBeNull();
    expect(visit("/services", { headers: { rsc: "1" } })).toBeNull();
    expect(visit("/services", { headers: { "sec-fetch-dest": "empty" } })).toBeNull();
  });
});
