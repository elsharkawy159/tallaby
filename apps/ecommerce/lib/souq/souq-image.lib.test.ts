import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SOUQ_OPTIMIZED_HOSTS, souqImageSrc } from "./souq-image.lib";

const STORAGE = "https://sakwqwocbccpyrmwjowq.supabase.co/storage/v1/object/public";

beforeAll(() => vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "sakwqwocbccpyrmwjowq"));
afterAll(() => vi.unstubAllEnvs());

describe("souqImageSrc", () => {
  it("returns null for no value", () => {
    for (const value of [null, undefined, "", "   "]) expect(souqImageSrc(value)).toBeNull();
  });

  // The shape of 2,081 of 2,203 listed products on production (2026-12-01).
  it("resolves a Storage path in the products bucket through the optimizer", () => {
    expect(souqImageSrc("015db0a0-876a/2026-11-27/1795746789212-fragrance.png")).toEqual({
      src: `${STORAGE}/products/015db0a0-876a/2026-11-27/1795746789212-fragrance.png`,
      optimized: true,
    });
  });

  it("drops a leading slash or a repeated bucket name", () => {
    expect(souqImageSrc("/s1/a.webp")?.src).toBe(`${STORAGE}/products/s1/a.webp`);
    expect(souqImageSrc("products/s1/a.jpg")?.src).toBe(`${STORAGE}/products/s1/a.jpg`);
  });

  it("uses the bucket it is given", () => {
    expect(souqImageSrc("tiles/home.jpg", "categories")?.src).toBe(`${STORAGE}/categories/tiles/home.jpg`);
  });

  // 121 products of one store: an import split each URL on "." (P5 blank photos).
  it("rejects the split-URL fragments that showed as blank cards", () => {
    for (const value of ["https://artisanalscent", "https://example", "com/wp-content/uploads/2026/01/375x500", "44853", "jpg"]) {
      expect(souqImageSrc(value)).toBeNull();
    }
  });

  it("passes a full Storage URL through the optimizer", () => {
    const url = `${STORAGE}/sellers/logos/u1/1796094576725-logo.png`;
    expect(souqImageSrc(url, "sellers")).toEqual({ src: url, optimized: true });
  });

  it("keeps an allowed photo host optimized and upgrades http and // to https", () => {
    expect(souqImageSrc("https://images.pexels.com/photos/1/p.jpeg?w=1280")).toEqual({
      src: "https://images.pexels.com/photos/1/p.jpeg?w=1280",
      optimized: true,
    });
    expect(souqImageSrc("http://images.unsplash.com/photo-1")?.src).toBe("https://images.unsplash.com/photo-1");
    expect(souqImageSrc("//images.unsplash.com/photo-1")?.src).toBe("https://images.unsplash.com/photo-1");
  });

  it("loads any other host as it is (the optimizer refuses it)", () => {
    expect(souqImageSrc("https://faster-eg.com/wp-content/uploads/logo.png", "sellers")).toEqual({
      src: "https://faster-eg.com/wp-content/uploads/logo.png",
      optimized: false,
    });
  });

  it("rejects other schemes and URLs with no path", () => {
    for (const value of ["data:image/png;base64,AAAA", "javascript:alert(1)", "blob:x", "https://shop.example.com/", "https://"]) {
      expect(souqImageSrc(value)).toBeNull();
    }
  });

  it("returns null when the Storage project is not configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "");
    expect(souqImageSrc("s1/a.jpg")).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "sakwqwocbccpyrmwjowq");
  });
});

describe("SOUQ_OPTIMIZED_HOSTS", () => {
  it("lists only hosts allowed in next.config.mjs remotePatterns", () => {
    const config = readFileSync(path.resolve(__dirname, "../../next.config.mjs"), "utf8");
    for (const host of SOUQ_OPTIMIZED_HOSTS) expect(config).toContain(`hostname: "${host}"`);
  });
});
