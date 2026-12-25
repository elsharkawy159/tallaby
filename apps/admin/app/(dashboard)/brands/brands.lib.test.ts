import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/utils", () => ({ getPublicUrl: (path: string, bucket: string) => `https://x.supabase.co/storage/v1/object/public/${bucket}/${path}` }));

import { brandLogoPath, brandLogoSrc } from "./brands.lib";

describe("brand logo", () => {
  it("saves the full address of an uploaded path, and reads the path back", () => {
    const path = "2026-12-25/1766-nile.png";
    const saved = brandLogoSrc(path);
    expect(saved).toBe(`https://x.supabase.co/storage/v1/object/public/brands/${path}`);
    expect(brandLogoPath(saved!)).toBe(path);
    expect(brandLogoSrc(saved!)).toBe(saved);
  });

  it("keeps an empty logo empty", () => {
    expect(brandLogoSrc("")).toBeUndefined();
    expect(brandLogoPath(null)).toBe("");
  });
});
