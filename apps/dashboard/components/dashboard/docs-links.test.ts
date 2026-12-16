import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DOCS_LINKS, docsUrl } from "@workspace/lib/docs/docs-links";
import { isStoreAppLive, STORE_APPS } from "@workspace/lib/integrations";
import { SIDEBAR_CONFIG } from "./sidebar.config";

const DASHBOARD = path.resolve(__dirname, "../..");
const CONTENT = path.resolve(DASHBOARD, "../marketing/content/docs");
const SETTINGS = path.join(DASHBOARD, "app/[locale]/(main)/stores/[storeId]/settings");

const liveSidebarHrefs = SIDEBAR_CONFIG.flatMap((entry) => {
  if (entry.kind === "divider") return [];
  const links = entry.kind === "group" ? entry.items : [entry];
  return [...(entry.kind === "group" && entry.href ? [entry.href] : []), ...links.filter((link) => link.status === "live").map((link) => link.href)];
});

/**
 * Settings pages that are not live yet, so they have no public docs page
 * (CLAUDE.md rule 22). Staff (F-09c) gets its page and link with F-09e, once
 * migration 0212 is applied and the feature goes live.
 */
const NOT_LIVE_SETTINGS = new Set(["staff"]);

const settingsHrefs = [
  "/stores/[storeId]/settings",
  ...readdirSync(SETTINGS)
    .filter((name) => existsSync(path.join(SETTINGS, name, "page.tsx")) && !NOT_LIVE_SETTINGS.has(name))
    .map((name) => `/stores/[storeId]/settings/${name}`),
];

/** The id the docs give a heading (apps/marketing/lib/docs/docs-markdown.server.ts). */
const headingId = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
    .replace(/ /g, "-");

describe("DOCS_LINKS", () => {
  it("covers every live sidebar link", () => {
    expect(liveSidebarHrefs.filter((href) => !DOCS_LINKS[href])).toEqual([]);
  });

  it("covers every store settings page", () => {
    expect(settingsHrefs.filter((href) => !DOCS_LINKS[href])).toEqual([]);
  });

  it("covers every live app", () => {
    expect(STORE_APPS.filter((app) => isStoreAppLive(app) && !DOCS_LINKS[`app:${app.key}`]).map((app) => app.key)).toEqual([]);
  });

  it("names only real apps", () => {
    const apps = new Set<string>(STORE_APPS.map((app) => `app:${app.key}`));
    expect(Object.keys(DOCS_LINKS).filter((key) => key.startsWith("app:") && !apps.has(key))).toEqual([]);
  });

  it("points only at docs pages and headings that exist, in both languages", () => {
    const broken = Object.entries(DOCS_LINKS).filter(([, link]) => {
      const [page, hash] = link.split("#");
      const files = ["ar", "en"].map((locale) => path.join(CONTENT, locale, `${page}.md`));
      if (!files.every((file) => existsSync(file))) return true;
      if (!hash) return false;
      const ids = [...readFileSync(files[1]!, "utf8").matchAll(/^#{2,6} (.+)$/gm)].map((match) => headingId(match[1]!));
      return !ids.includes(hash);
    });
    expect(broken).toEqual([]);
  });

  it("prefixes Arabic only", () => {
    expect(docsUrl("/orders/shipping", "ar")).toMatch(/\/ar\/orders\/shipping$/);
    expect(docsUrl("/orders/shipping", "en")).toMatch(/^https?:\/\/docs\.[^/]+\/orders\/shipping$/);
  });
});
