import { describe, expect, it } from "vitest";
import appsAr from "@/messages/marketing/apps.ar.json";
import appsEn from "@/messages/marketing/apps.en.json";
import docsAr from "@/messages/marketing/docs.ar.json";
import docsEn from "@/messages/marketing/docs.en.json";
import siteAr from "@/messages/marketing/site.ar.json";
import siteEn from "@/messages/marketing/site.en.json";
import themesAr from "@/messages/marketing/themes.ar.json";
import themesEn from "@/messages/marketing/themes.en.json";
import { isCompareHubPublic } from "@/lib/marketing/compare.lib";
import { contentPagePaths } from "@/lib/marketing/content-routes.lib";
import { localizedUrl } from "@/lib/marketing/seo.lib";
import { SISTER_SITES, footerHubLinks, sisterSiteHome, sisterSiteLinks } from "@/lib/marketing/sister-sites.lib";
import { templatesRedirect } from "@/lib/themes/themes-routing";
import { redirects } from "../../redirects.mjs";

const rows = redirects as { source: string }[];

const LOCALES = ["ar", "en"] as const;

describe("sister-site footer links", () => {
  it("gives each subsite's home page on its own host, in the visitor's language", () => {
    expect(sisterSiteHome("themes", "ar")).toBe("https://themes.tallaby.com");
    expect(sisterSiteHome("themes", "en")).toBe("https://themes.tallaby.com/en");
    expect(sisterSiteHome("apps", "ar")).toBe("https://apps.tallaby.com");
    expect(sisterSiteHome("apps", "en")).toBe("https://apps.tallaby.com/en");
    // docs: English is unprefixed, Arabic lives under /ar.
    expect(sisterSiteHome("docs", "ar")).toBe("https://docs.tallaby.com/ar");
    expect(sisterSiteHome("docs", "en")).toBe("https://docs.tallaby.com");
    for (const locale of LOCALES) expect(sisterSiteHome("www", locale)).toBe(localizedUrl(locale, "/"));
  });

  it("links every site to exactly the other three, with absolute URLs", () => {
    for (const from of SISTER_SITES) {
      for (const locale of LOCALES) {
        const links = sisterSiteLinks(from, locale);
        expect(links.map((link) => link.site).sort()).toEqual(SISTER_SITES.filter((site) => site !== from).sort());
        for (const { href } of links) expect(href).toMatch(/^https?:\/\//);
      }
    }
  });

  it("never links to an address that redirects (the old /templates)", () => {
    for (const from of SISTER_SITES) {
      for (const locale of LOCALES) {
        for (const { href } of sisterSiteLinks(from, locale)) {
          expect(href).not.toContain("/templates");
          expect(templatesRedirect(new URL(href).pathname, "")).toBeNull();
        }
      }
    }
  });

  it("has the same footer keys in Arabic and English, including the sister-site labels", () => {
    const pairs: [string, Record<string, string>, Record<string, string>, string[]][] = [
      ["siteFooter", siteAr.siteFooter, siteEn.siteFooter, ["apps", "industries", "solutions", "compare"]],
      ["themes.footer", themesAr.themes.footer, themesEn.themes.footer, ["site", "docs", "apps"]],
      ["docs.footer", docsAr.docs.footer, docsEn.docs.footer, ["site", "themes", "apps"]],
      ["apps.footer", appsAr.apps.footer, appsEn.apps.footer, ["site", "themes", "docs"]],
    ];
    for (const [name, ar, en, required] of pairs) {
      expect(Object.keys(ar).sort(), name).toEqual(Object.keys(en).sort());
      for (const key of required) {
        expect(ar[key], `${name}.${key} (ar)`).toBeTruthy();
        expect(en[key], `${name}.${key} (en)`).toBeTruthy();
      }
    }
  });
});

describe("footer links to the www hubs", () => {
  it("links /industries and /solutions always, and /compare only while the compare hub is public", () => {
    expect(footerHubLinks(true).map((link) => link.href)).toEqual(["/industries", "/solutions", "/compare"]);
    expect(footerHubLinks(false).map((link) => link.href)).toEqual(["/industries", "/solutions"]);
  });

  it("only links pages the site serves and lists in the sitemap, never a redirect source", () => {
    for (const comparePublic of [true, false]) {
      const served = contentPagePaths(comparePublic);
      for (const { href } of footerHubLinks(isCompareHubPublic(comparePublic))) {
        expect(served, href).toContain(href);
        for (const prefix of ["", "/en"]) {
          expect(rows.some((r) => r.source === `${prefix}${href}`)).toBe(false);
        }
      }
    }
  });

  it("has a footer label for every hub link", () => {
    for (const { key } of footerHubLinks(true)) {
      expect((siteAr.siteFooter as Record<string, string>)[key], key).toBeTruthy();
      expect((siteEn.siteFooter as Record<string, string>)[key], key).toBeTruthy();
    }
  });
});
