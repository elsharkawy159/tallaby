import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APPS, localize, usedCategories } from "@workspace/apps";
import { searchIn } from "@/lib/themes/theme-filters.lib";
import ar from "@/messages/marketing/apps.ar.json";
import en from "@/messages/marketing/apps.en.json";
import { proxy } from "@/proxy";
import { APP_GOALS, SITE_APPS, appAvailability, appList, appLogoSrc, findSiteApp, isOpen, relatedApps } from "./apps-catalog";
import { RESERVED_APP_SLUGS, appsDecision } from "./apps-routing";
import { APP_SEARCH_SUGGESTIONS } from "./apps-search.lib";
import { APPS_TITLE_MAX, appPageTitle, appsRobots, appsSitemap } from "./apps-seo.lib";
import { appsPath, appsUrl, installHref } from "./apps-urls.lib";

vi.mock("@/supabase/middleware", () => ({ updateSession: vi.fn(async (_request: unknown, response: Response) => response) }));
const { updateSession } = await import("@/supabase/middleware");

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

async function ask(url: string, headers: Record<string, string> = {}) {
  const response = await proxy(new NextRequest(url, { headers: { host: new URL(url).host, ...headers } }));
  const rewrite = response.headers.get("x-middleware-rewrite");
  return { status: response.status, location: response.headers.get("location"), rewrite: rewrite ? new URL(rewrite).pathname + new URL(rewrite).search : null };
}

describe("apps.tallaby.com routing (F-124)", () => {
  it.each([
    ["/", "/ar/apps-site"],
    ["/en", "/en/apps-site"],
    ["/all?q=bosta&category=shipping", "/ar/apps-site/all?q=bosta&category=shipping"],
    ["/bosta", "/ar/apps-site/bosta"],
    ["/en/size-chart", "/en/apps-site/size-chart"],
    ["/categories/shipping", "/ar/apps-site/categories/shipping"],
    ["/robots.txt", "/ar/apps-site/files/robots"],
    ["/sitemap.xml", "/ar/apps-site/files/sitemap"],
    ["/llms.txt", "/ar/apps-site/files/llms"],
  ])("serves %s", async (asked, target) => {
    expect((await ask(`https://apps.tallaby.com${asked}`)).rewrite).toBe(target);
  });

  it.each(["/a/b", "/Bosta", "/bosta.md", "/categories", "/categories/a/b", "/files", "/files/robots", "/apps-site/all", "/llms-full.txt", "/storefront/x"])("shows the apps 404 for %s", async (asked) => {
    expect((await ask(`https://apps.tallaby.com${asked}`)).rewrite).toBe("/ar/apps-site/_missing");
    expect((await ask(`https://apps.tallaby.com/en${asked}`)).rewrite).toBe("/en/apps-site/_missing");
  });

  it("drops the Arabic prefix for good, keeping the query", async () => {
    expect(await ask("https://apps.tallaby.com/ar/bosta?x=1")).toMatchObject({ status: 308, location: "https://apps.tallaby.com/bosta?x=1" });
  });

  it("makes no session call and never guesses the language", async () => {
    const english = { "cf-ipcountry": "US", "accept-language": "en-US", "sec-fetch-dest": "document" };
    expect((await ask("https://apps.tallaby.com/all", english)).rewrite).toBe("/ar/apps-site/all");
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("the internal path is a 404 on every other host", async () => {
    for (const asked of ["/apps-site", "/apps-site/all", "/en/apps-site/bosta"]) expect((await ask(`https://www.tallaby.com${asked}`)).status, asked).toBe(404);
  });
});

describe("the apps it shows", () => {
  const list = (tallabyPayLive = true) => appList("en", { tallabyPayLive });

  it("every app of the App Center, except the hidden ones", () => {
    expect(APPS.length - SITE_APPS.length).toBe(3);
    expect(findSiteApp("tallaby-chat")).toBeNull();
    expect(findSiteApp("sms")).toBeNull();
    expect(findSiteApp("catalog-share")).toBeNull();
    expect(findSiteApp("whatsapp")).not.toBeNull();
    expect(new Set(list().map(({ slug }) => slug)).size).toBe(SITE_APPS.length);
  });

  it("no app's address is another page's", () => {
    for (const { slug } of APPS) expect(RESERVED_APP_SLUGS).not.toContain(slug);
  });

  it("open apps first; coming-soon, request-only and switched-off ones are never open", () => {
    const items = list(false);
    const firstClosed = items.findIndex((app) => !isOpen(app));
    expect(items.slice(firstClosed).some(isOpen)).toBe(false);
    const availability = Object.fromEntries(items.map((app) => [app.id, app.availability]));
    expect(availability).toMatchObject({ bosta: "open", aramex: "soon", whatsapp: "open", tallaby_pay: "soon" });
    expect(list().find(({ id }) => id === "tallaby_pay")?.availability).toBe("open");
  });

  it("each home row has at least three open apps, even without Tallaby Pay", () => {
    const open = new Set(list(false).filter(isOpen).map(({ id }) => id));
    for (const goal of APP_GOALS) expect(goal.apps.filter((id) => open.has(id)).length, goal.id).toBeGreaterThanOrEqual(3);
  });

  it("finds apps in Arabic, English and by what they do", () => {
    const find = (query: string) => {
      const items = list();
      return items.filter(searchIn(items, query)).map(({ id }) => id);
    };
    expect(find("بوسطه")).toContain("bosta");
    expect(find("Bosta")).toContain("bosta");
    expect(find("خصم")).toContain("coupons");
    expect(find("discount")).toContain("automatic_discounts");
  });

  it("home rows: four live apps each, never repeated, an even count, and no shipping company alone", () => {
    expect(APP_GOALS.length % 2).toBe(0);
    const ids = APP_GOALS.flatMap(({ apps }) => apps);
    expect(new Set(ids).size).toBe(ids.length);
    for (const goal of APP_GOALS) {
      expect(goal.apps, goal.id).toHaveLength(4);
      for (const id of goal.apps) {
        const app = SITE_APPS.find((item) => item.id === id);
        expect(app, id).toBeDefined();
        expect(app!.status, id).toBe("live");
        expect(app!.installMode, id).not.toBe("request");
      }
      expect(goal.apps.filter((id) => SITE_APPS.find((app) => app.id === id)!.category === "shipping").length, goal.id).not.toBe(1);
    }
  });

  it("shows a cart reminder app as coming until its own switch is on (F-158)", () => {
    const of = (switches: Parameters<typeof appAvailability>[1]) =>
      ["cart-reminders-whatsapp", "cart-reminders-email"].map((slug) => appAvailability(findSiteApp(slug)!, switches));
    expect(of({ tallabyPayLive: true })).toEqual(["soon", "soon"]);
    expect(of({ tallabyPayLive: true, cartReminders: ["cart_reminders_email"] })).toEqual(["soon", "open"]);
    expect(of({ tallabyPayLive: false, cartReminders: ["cart_reminders_whatsapp", "cart_reminders_email"] })).toEqual(["open", "open"]);
  });

  it("suggests the same category first, open ones before coming ones", () => {
    const related = relatedApps(list(), { id: "bosta", category: "shipping" }, 6);
    expect(related).toHaveLength(6);
    expect(related.map(({ id }) => id).slice(0, 4)).toEqual(["shipblu", "wassalha", "mylerz", "jt_express"]);
    expect(related.some(({ id }) => id === "bosta")).toBe(false);
    // Past two coming ones, only open apps, those that work in the same place first.
    expect(related.slice(4).every(isOpen)).toBe(true);
    expect(related.slice(4).every(({ id }) => SITE_APPS.find((app) => app.id === id)!.surfaces.some((s) => findSiteApp("bosta")!.surfaces.includes(s)))).toBe(true);
  });

  it("a category with many open apps shows only open ones", () => {
    const related = relatedApps(list(), { id: "coupons", category: "marketing" }, 6);
    expect(related.every((app) => isOpen(app) && app.category === "marketing" && app.id !== "coupons")).toBe(true);
  });

  it("links every open app from another app's page", () => {
    const items = list();
    const linked = new Set(items.flatMap((app) => relatedApps(items, app, 6).map(({ id }) => id)));
    expect(items.filter((app) => isOpen(app) && !linked.has(app.id)).map(({ id }) => id)).toEqual([]);
  });

  it("every word offered on an empty search finds apps, in both languages", () => {
    for (const [locale, messages] of [["ar", ar], ["en", en]] as const) {
      const items = appList(locale, { tallabyPayLive: true });
      for (const id of APP_SEARCH_SUGGESTIONS) {
        const word = messages.apps.list.suggestions[id];
        expect(items.filter(searchIn(items, word)).length, `${locale} ${word}`).toBeGreaterThan(0);
      }
    }
  });

  it("every logo file is on this site too, the same as the dashboard's", () => {
    const root = path.resolve(__dirname, "../../../..");
    for (const app of SITE_APPS) {
      const src = appLogoSrc(app);
      if (!src) continue;
      const file = path.join(root, "apps/marketing/public", src);
      expect(fs.existsSync(file), src).toBe(true);
      if (src.startsWith("/app-logos/")) expect(fs.readFileSync(file).equals(fs.readFileSync(path.join(root, "apps/dashboard/public", src))), src).toBe(true);
    }
  });
});

describe("its words", () => {
  const keys = (value: unknown, prefix = ""): string[] =>
    typeof value === "object" && value !== null ? Object.entries(value).flatMap(([key, inner]) => keys(inner, `${prefix}${key}.`)) : [prefix];

  it("same keys in both languages", () => {
    expect(keys(ar)).toEqual(keys(en));
  });

  it("names every category, goal, place and payment method the apps use", () => {
    for (const { apps } of [ar, en]) {
      for (const category of usedCategories()) expect(apps.categories).toHaveProperty(category);
      for (const { id } of APP_GOALS) expect(apps.goals).toHaveProperty(id);
      for (const app of SITE_APPS) {
        for (const surface of app.surfaces) expect(apps.surfaces, app.id).toHaveProperty(surface.replaceAll(".", "_"));
        for (const method of app.paymentMethods) expect(apps.paymentMethods, app.id).toHaveProperty(method);
      }
    }
  });

  it("never shows a price (owner, 2026-11-05)", () => {
    const site = JSON.stringify([ar.apps.app, en.apps.app, ar.apps.home, en.apps.home, ar.apps.list, en.apps.list]);
    expect(site).not.toMatch(/\$|\bfree\b|مجان|جنيه|دولار/i);
  });
});

describe("titles", () => {
  const languages = [["ar", ar], ["en", en]] as const;
  const appTitle = (locale: "ar" | "en", slug: string) => {
    const { apps } = locale === "ar" ? ar : en;
    const app = findSiteApp(slug)!;
    const name = localize(app.name, locale);
    return appPageTitle({ full: apps.app.metaTitle.replace("{name}", name), name, siteName: apps.meta.siteName });
  };

  it(`every app page's title, " | {siteName}" included, is ${APPS_TITLE_MAX} characters or fewer`, () => {
    for (const [locale, { apps }] of languages) {
      expect(apps.meta.titleTemplate).toBe(`%s | ${apps.meta.siteName}`);
      for (const { slug } of SITE_APPS) expect(`${appTitle(locale, slug)} | ${apps.meta.siteName}`.length, `${locale} ${slug}`).toBeLessThanOrEqual(APPS_TITLE_MAX);
    }
  });

  it("the list and every category title fit too", () => {
    for (const [locale, { apps }] of languages) {
      const suffix = ` | ${apps.meta.siteName}`;
      expect(`${apps.list.metaTitle}${suffix}`.length, `${locale} list`).toBeLessThanOrEqual(APPS_TITLE_MAX);
      const categories = apps.categories as Record<string, { title: string }>;
      for (const id of usedCategories()) expect(`${categories[id]!.title}${suffix}`.length, `${locale} ${id}`).toBeLessThanOrEqual(APPS_TITLE_MAX);
    }
  });

  it("keeps the full title for short names and falls back to the name for long ones", () => {
    expect(appTitle("en", "bosta")).toBe("Bosta for your online store");
    expect(appTitle("ar", "cross-sell")).toBe("المنتجات المكملة (Cross-selling)");
  });
});

describe("addresses", () => {
  it("links in the visitor's language", () => {
    expect(appsPath("ar", "/bosta")).toBe("/bosta");
    expect(appsPath("en", "/")).toBe("/en");
    expect(appsUrl("ar", "/")).toBe("https://apps.tallaby.com");
    expect(installHref("en", "size-chart")).toMatch(/\/en\/apps\/install\?app=size-chart$/);
    expect(installHref("ar", "bosta")).toMatch(/[^n]\/apps\/install\?app=bosta$/);
  });

  it("every sitemap address routes to a real page, in both languages, and no page is missing", () => {
    const locations = [...appsSitemap().matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]!));
    const pages = ["", "/all", ...usedCategories().map((id) => `/categories/${id}`), ...SITE_APPS.map(({ slug }) => `/${slug}`)];
    const expected = ["ar", "en"].flatMap((locale) => pages.map((page) => `/${locale}/apps-site${page}`));
    const actual = locations.map(({ origin, pathname }) => {
      expect(origin).toBe("https://apps.tallaby.com");
      const decision = appsDecision(pathname);
      return decision.action === "rewrite" ? decision.path : decision.action;
    });
    expect([...actual].sort()).toEqual(expected.sort());
  });

  it("robots lets crawlers in and names the sitemap", () => {
    expect(appsRobots()).toContain("Sitemap: https://apps.tallaby.com/sitemap.xml");
  });
});
