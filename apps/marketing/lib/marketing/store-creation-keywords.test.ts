import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findSolution } from "./solutions.lib";

/**
 * Each store-creation page owns one Arabic keyword variant in its title and
 * H1, so the pages don't compete with each other, and the three solution
 * pages link to each other (and the home page links to all three).
 */

type Json = Record<string, any>;

const read = (file: string): Json =>
  JSON.parse(readFileSync(path.join(__dirname, "../../messages/marketing", file), "utf8"));

const homeAr = read("home.ar.json");
const homeEn = read("home.en.json");
const keywordsAr = read("keywords.ar.json");

const HEAD = "إنشاء متجر إلكتروني";
const OWNED = {
  "free-online-store": "مجاني",
  "online-store-egypt": "في مصر",
  "create-online-store": "خطوات",
} as const;
const SLUGS = Object.keys(OWNED) as (keyof typeof OWNED)[];

const stripTags = (value: string) => value.replace(/<[^>]+>/g, "");

describe("store-creation keyword ownership", () => {
  it("home title owns the head term and none of the variants", () => {
    const title: string = homeAr.meta.home.title;
    expect(title).toContain(HEAD);
    for (const modifier of Object.values(OWNED)) expect(title).not.toContain(modifier);
    expect(stripTags(homeAr.home.hero.title)).toContain(HEAD);
  });

  it.each(SLUGS)("%s owns its modifier in the meta title and H1, and no other page's", (slug) => {
    const metaTitle: string = keywordsAr.meta[`solution-${slug}`].title;
    const h1 = stripTags(keywordsAr.solutionPages[slug].title);
    for (const text of [metaTitle, h1]) {
      expect(text).toContain(HEAD);
      expect(text).toContain(OWNED[slug]);
      for (const other of SLUGS.filter((s) => s !== slug)) expect(text).not.toContain(OWNED[other]);
    }
    if (slug === "create-online-store") expect(metaTitle.startsWith("خطوات")).toBe(true);
  });

  it.each(SLUGS)("%s links to the other two store-creation pages", (slug) => {
    const hrefs = findSolution(slug)?.related.map((item) => item.href) ?? [];
    for (const other of SLUGS.filter((s) => s !== slug)) expect(hrefs).toContain(`/solutions/${other}`);
  });

  it("home steps link labels exist in both locales", () => {
    for (const messages of [homeAr, homeEn]) {
      const guides = messages.home.steps.guides;
      for (const key of ["label", "create", "free", "egypt"]) expect(typeof guides[key]).toBe("string");
    }
  });
});
