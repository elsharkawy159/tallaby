import { describe, expect, it } from "vitest";
import { parseStoreHeroBanners, storeHeroBannersSchema } from "./hero-banners.dto";

describe("storeHeroBannersSchema", () => {
  it("accepts https URLs and root-relative paths", () => {
    expect(storeHeroBannersSchema.parse([" https://cdn.example.com/a.jpg ", "/template-photos/b.jpg"])).toEqual([
      "https://cdn.example.com/a.jpg",
      "/template-photos/b.jpg",
    ]);
  });

  it("rejects other schemes, protocol-relative and unsafe URLs", () => {
    for (const bad of ["http://x.com/a.jpg", "javascript:alert(1)", "data:image/png;base64,AA", "//evil.com/a.jpg", "/\\evil.com/a.jpg", "/\\\\evil.com/a.jpg", "https://x.com\\@evil.com/a.jpg", "https://x.com/a b.jpg", 'https://x.com/"a', "stock:photo:1", ""]) {
      expect(storeHeroBannersSchema.safeParse([bad]).success, bad).toBe(false);
    }
  });

  it("takes 1 to 8 banners", () => {
    expect(storeHeroBannersSchema.safeParse([]).success).toBe(false);
    expect(storeHeroBannersSchema.safeParse(Array.from({ length: 8 }, (_, i) => `https://x.com/${i}.jpg`)).success).toBe(true);
    expect(storeHeroBannersSchema.safeParse(Array.from({ length: 9 }, (_, i) => `https://x.com/${i}.jpg`)).success).toBe(false);
  });

  it("rejects a too-long URL", () => {
    expect(storeHeroBannersSchema.safeParse([`https://x.com/${"a".repeat(2048)}`]).success).toBe(false);
  });
});

describe("parseStoreHeroBanners", () => {
  it("is null when not set, empty or broken", () => {
    expect(parseStoreHeroBanners(null)).toBeNull();
    expect(parseStoreHeroBanners({})).toBeNull();
    expect(parseStoreHeroBanners({ heroBanners: [] })).toBeNull();
    expect(parseStoreHeroBanners({ heroBanners: "https://x.com/a.jpg" })).toBeNull();
    expect(parseStoreHeroBanners({ heroBanners: ["javascript:alert(1)"] })).toBeNull();
  });

  it("reads a saved list", () => {
    expect(parseStoreHeroBanners({ currency: "EGP", heroBanners: ["https://x.com/a.jpg"] })).toEqual(["https://x.com/a.jpg"]);
  });
});
