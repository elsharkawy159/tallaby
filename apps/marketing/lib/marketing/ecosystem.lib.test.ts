import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ar from "@/messages/marketing/ecosystem.ar.json";
import en from "@/messages/marketing/ecosystem.en.json";
import { contentPagePaths } from "./content-routes.lib";
import { ECOSYSTEM_JOURNEY, ECOSYSTEM_PRODUCTS, ecosystemHref, ecosystemMore, ecosystemProducts } from "./ecosystem.lib";
import { STATIC_PAGE_LASTMOD } from "./sitemap.lib";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};

describe("ecosystem products", () => {
  it("has a picture, readable colours and words in both languages for every card", () => {
    for (const { id, bg, ink } of ECOSYSTEM_PRODUCTS) {
      expect(existsSync(path.resolve(__dirname, `../../public/marketing/ecosystem/${id}.webp`)), id).toBe(true);
      expect(contrast(bg, ink), id).toBeGreaterThanOrEqual(4.5);
      for (const messages of [ar, en]) {
        expect(messages.ecosystem.products[id].name).toBeTruthy();
        expect(messages.ecosystem.products[id].body).toBeTruthy();
      }
    }
  });

  it("links pages that exist, and other Tallaby sites in the visitor's language", () => {
    const pages = new Set([...Object.keys(STATIC_PAGE_LASTMOD), ...contentPagePaths()]);
    for (const { id } of ECOSYSTEM_PRODUCTS) {
      const href = ecosystemHref(id, "ar");
      if (href.startsWith("/")) expect(pages.has(href), href).toBe(true);
      else {
        expect(href).not.toMatch(/\/(ar|en)(\/|$)/);
        expect(ecosystemHref(id, "en")).toMatch(/\/en(\/|$)/);
      }
    }
  });

  it("hides Tallaby Pay while its switch is off", () => {
    expect(ecosystemProducts(true)).toHaveLength(ECOSYSTEM_PRODUCTS.length);
    expect(ecosystemProducts(false).map((product) => product.id)).not.toContain("pay");
  });

  it("has words for every step and every other site", () => {
    for (const { ecosystem } of [ar, en]) {
      expect(Object.keys(ecosystem.journey.steps)).toEqual(ECOSYSTEM_JOURNEY.map((step) => step.id));
      expect(Object.keys(ecosystem.more.items)).toEqual(ecosystemMore("en").map((item) => item.id));
    }
  });
});
