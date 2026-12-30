import { describe, expect, it, vi } from "vitest";

const redirect = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({ redirect }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));

const { redirectToStorePage } = await import("./legacy-store-redirect.server");

describe("redirectToStorePage", () => {
  const open = async (path: string, query: Record<string, string> = {}) => {
    await redirectToStorePage(Promise.resolve({ storeId: "s1" }), Promise.resolve(query), path);
    return redirect.mock.lastCall?.[0];
  };

  it("keeps the query, before the section", async () => {
    expect(await open("settings/delivery", { a: "1" })).toEqual({ href: "/stores/s1/settings/delivery?a=1", locale: "en" });
    expect(await open("settings#social", { a: "1" })).toEqual({ href: "/stores/s1/settings?a=1#social", locale: "en" });
    expect(await open("settings#social")).toEqual({ href: "/stores/s1/settings#social", locale: "en" });
  });
});
