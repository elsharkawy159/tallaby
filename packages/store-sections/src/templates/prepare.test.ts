/**
 * Regression guards for `prepare.ts` reading the `form` settings of Liquid
 * code sections (kit newsletter and contact page): only a setting whose TYPE
 * is `form` is a form kind, and a tree template's output is byte for byte
 * what it was before that change.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { SiteConfig } from "../config/schema";
import { liquidSection } from "./_liquid";
import { prepareTemplateForStore, templateFormNeeds } from "./prepare";

const FILE = `<p>{{ section.settings.form }}</p>
{% schema %}
{"name":{"ar":"قسم","en":"Section"},"settings":[{"id":"form","type":"text","label":{"ar":"نص","en":"Text"},"default":"contact"}]}
{% endschema %}`;

const site = (config: Partial<SiteConfig>): SiteConfig =>
  ({ schemaVersion: 1, designSystem: {}, header: null, footer: null, settings: { defaultLocale: "ar", locales: ["ar", "en"] }, pages: [], ...config }) as unknown as SiteConfig;

describe("a code section's setting named form that is not of type form", () => {
  const section = liquidSection("t")("x", FILE, { form: "contact" });
  const config = site({ pages: [{ slug: "home", isHome: true, name: "الرئيسية", showInNav: true, seo: {}, content: { sections: [section] } }] as SiteConfig["pages"] });

  it("is not a form the template needs, and is left alone for the store", () => {
    expect(templateFormNeeds(config)).toEqual([]);
    const applied = prepareTemplateForStore(config, { defaultLocale: "ar", formIds: { contact: "c1" } });
    const code = applied.pages[0]!.content.sections[0]!.componentTree![0]!.children[0]!;
    expect(code.props.settings).toEqual({ form: { ar: "contact", en: "contact" } });
    expect(JSON.stringify(applied)).not.toContain("c1");
  });
});

describe("a tree template", () => {
  // The frozen build of fashion-luxe v6, the tree look (its look-guard fixture until fashion-luxe became a Liquid theme,
  // plan task 8; moved here unchanged). Test data only: this guard moves only if this file does.
  const config = JSON.parse(readFileSync(join(__dirname, "__fixtures__", "tree-site.fashion-luxe.v6.json"), "utf8")).config as SiteConfig;

  it("gets byte for byte what it got before code form settings were read", () => {
    const output = JSON.stringify({
      needs: templateFormNeeds(config),
      ar: prepareTemplateForStore(config, { defaultLocale: "ar", storeName: "متجر سارة", formIds: { newsletter: "n-1", contact: "c-1" }, year: 2027 }),
      en: prepareTemplateForStore(config, { defaultLocale: "en", storeName: "Sara", year: 2027 }),
    });
    expect(templateFormNeeds(config)).toEqual(["newsletter", "contact"]);
    // sha256 of the same output from prepare.ts as of 5e41009d~1 (before it read code `form` settings).
    expect(createHash("sha256").update(output).digest("hex")).toBe("9f24fc52d54e44335ae8fe00ffb0c0f98e3d1d9004a3f46287f2de2a439c29cf");
  });
});
