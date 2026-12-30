import { afterEach, describe, expect, it, vi } from "vitest";
import { priceNow } from "./campaign-price.lib";
import { egpAmountText, resolveImageUrl } from "./format";

describe("egpAmountText", () => {
  it("writes whole pounds in Arabic and English", () => {
    expect(egpAmountText(20_000, "ar")).toBe("200 جنيه");
    expect(egpAmountText(20_000, "en")).toBe("EGP 200");
    expect(egpAmountText(200, "ar")).toBe("2 جنيه");
    expect(egpAmountText(200, "en")).toBe("EGP 2");
  });

  it("keeps piastres and groups thousands", () => {
    expect(egpAmountText(50, "en")).toBe("EGP 0.50");
    expect(egpAmountText(150, "ar")).toBe("1.50 جنيه");
    expect(egpAmountText(149_900, "en")).toBe("EGP 1,499");
  });
});

describe("resolveImageUrl", () => {
  afterEach(() => vi.unstubAllEnvs());
  const env = (projectId: string, url: string) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", projectId);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  };

  it("builds the full address from either project setting", () => {
    env("abc", "");
    expect(resolveImageUrl(["seller/red shoe.webp"])).toBe("https://abc.supabase.co/storage/v1/object/public/products/seller/red%20shoe.webp");
    env("", "https://xyz.supabase.co/");
    expect(resolveImageUrl([{ url: "a/b.png" }])).toBe("https://xyz.supabase.co/storage/v1/object/public/products/a/b.png");
    env("", "");
    expect(resolveImageUrl(["a.png"])).toBeNull();
  });

  it("keeps a full address and drops nothing-pictures", () => {
    env("abc", "");
    expect(resolveImageUrl("https://cdn.example/x.png")).toBe("https://cdn.example/x.png");
    for (const none of [null, [], [""], [{}]]) expect(resolveImageUrl(none)).toBeNull();
  });
});

describe("priceNow", () => {
  const now = Date.parse("2026-12-30T00:00:00Z");
  it("shows the offer only while it runs", () => {
    expect(priceNow({ list: 100, final: 80 }, now)).toEqual({ price: 80, oldPrice: 100 });
    expect(priceNow({ list: 100, final: 80, discountEndsAt: "2026-12-31T00:00:00Z" }, now)).toEqual({ price: 80, oldPrice: 100 });
    expect(priceNow({ list: 100, final: 80, discountEndsAt: "2026-12-29T00:00:00Z" }, now)).toEqual({ price: 100, oldPrice: null });
    expect(priceNow({ list: 80, final: 80 }, now)).toEqual({ price: 80, oldPrice: null });
  });
});
