import { describe, expect, it } from "vitest";
import siteAr from "@/messages/marketing/site.ar.json";
import siteEn from "@/messages/marketing/site.en.json";
import { alternativesLinkTargets, COMPETITORS, factsCheckedOn, isAlternativesHubPublic, MAX_FACT_AGE_DAYS } from "./compare.lib";
import { footerColumns } from "./footer-links.lib";
import { BLOG_POSTS } from "./blog.data";
import { contentPagePaths } from "./content-routes.lib";
import { STATIC_PAGE_LASTMOD } from "./sitemap.lib";
import { redirects } from "../../redirects.mjs";

const NOW = Date.now();
const rows = redirects as { source: string }[];
const links = (locale: string, now = NOW) => footerColumns(locale, now).flatMap((column) => column.links);

describe("footer links", () => {
  it("links only pages in the sitemap, themes.tallaby.com and other Tallaby sites, never a redirect", () => {
    const listed = new Set([...Object.keys(STATIC_PAGE_LASTMOD), "/changelog", ...contentPagePaths(), ...BLOG_POSTS.map((post) => `/blog/${post.id}`)]);
    for (const { href } of links("ar")) {
      if (href.startsWith("https://")) continue;
      if (href !== "/themes") expect(listed.has(href), href).toBe(true);
      for (const prefix of ["", "/en"]) expect(rows.some((row) => row.source === `${prefix}${href}`), href).toBe(false);
    }
  });

  it("links each page once, with a title and a label in both languages", () => {
    for (const locale of ["ar", "en"]) {
      const hrefs = links(locale).map((link) => link.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
    }
    for (const nav of [siteAr.footerNav, siteEn.footerNav]) {
      for (const column of footerColumns("ar", NOW)) {
        expect((nav.titles as Record<string, string>)[column.id], column.id).toBeTruthy();
        for (const link of column.links) if ("key" in link) expect((nav.links as Record<string, string>)[link.key], link.key).toBeTruthy();
      }
    }
  });

  it("links every public alternatives page, and drops the column when none is public", () => {
    const hrefs = links("ar").map((link) => link.href);
    for (const { id } of alternativesLinkTargets(NOW)) expect(hrefs).toContain(`/alternatives/${id}`);
    const newest = Math.max(...COMPETITORS.map((competitor) => Date.parse(factsCheckedOn(competitor))));
    const stale = newest + (MAX_FACT_AGE_DAYS + 2) * 24 * 60 * 60 * 1000;
    expect(isAlternativesHubPublic(undefined, stale)).toBe(false);
    expect(footerColumns("ar", stale).some((column) => column.id === "compare")).toBe(false);
  });
});
