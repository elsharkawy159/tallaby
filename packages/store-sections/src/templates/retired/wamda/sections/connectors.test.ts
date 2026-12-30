/**
 * Wamda's connector board on its own: the size and CSS limits, the drawn port
 * faces and device icons, where each tile and chip goes (the first category
 * whose name holds its name, else the store's search for it), every part
 * hiding on its own, both languages, no script, no empty heading, logical CSS
 * only, and settings that cover what the theme writes and binds.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { collectCatalogQueries } from "../../../../core/registry";
import { storeSectionRegistry } from "../../../../render";
import { resolveDemoCatalog } from "../../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../../kit/index";
import { DEMO } from "../demo";
import { BIND, HOME } from "../home";
import { CONNECTOR_KINDS, CONNECTOR_TILES, DEVICE_CHIPS, DEVICE_KINDS, connectors } from "./connectors";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:|border-(top|bottom)-(left|right)-radius/;

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, catalog: "bare" | "full" = "full") {
  const instance = place("x", make, settings);
  const code = instance.componentTree![0]!.children[0]!;
  const ctx = storeContext(locale, catalog === "bare" ? "bare" : "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), catalog === "bare" ? null : DEMO, locale);
  return renderCodeHtml(code, ctx);
}
type Schema = { name: { ar: string; en: string }; settings: { id: string; type: string; label: { ar: string; en: string }; default?: unknown; options?: { value: string }[] }[] };
const schema = () => connectors().schema as unknown as Schema;
const composedSchema = () => {
  const file = composeSection(connectors());
  const start = file.indexOf("{% schema %}") + "{% schema %}".length;
  return JSON.parse(file.slice(start, file.indexOf("{% endschema %}"))) as { settings: { id?: string }[] };
};
/** The `<a>` of the tile or chip whose visible name is `name`. */
const hrefOf = (html: string, name: string) => {
  const at = html.indexOf(`>${name}</span>`);
  const open = html.lastIndexOf("<a ", at);
  return /href="([^"]*)"/.exec(html.slice(open, at))?.[1];
};

describe("wamda connector board", () => {
  it("composes well under the limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(connectors());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("x", connectors()).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(connectors().css)).toBe(false);
    expect(connectors().css).not.toContain(":has(");
    expect(connectors().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it.each(["ar", "en"] as const)("draws five port faces on their cables and four device chips in %s", (locale) => {
    const html = draw(connectors(), locale, { tone: "ink" });
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain('class="cn cn--ink"');
    expect(html).not.toMatch(/<script/i);
    expect(COUNT(html, 'class="cn__item"')).toBe(CONNECTOR_TILES);
    expect(COUNT(html, 'class="cn__svg"')).toBe(CONNECTOR_TILES);
    expect(COUNT(html, 'class="cn__cord"')).toBe(CONNECTOR_TILES);
    expect(COUNT(html, 'class="cn__chip"')).toBe(DEVICE_CHIPS);
    expect(COUNT(html, 'class="cn__ico"')).toBe(DEVICE_CHIPS);
    expect(html).toContain('class="cn__tile cn__tile--usb-c"');
    expect(html).toContain('class="cn__tile cn__tile--wireless"');
    expect(html).toMatch(/<h2 class="cn__heading" data-setting="heading"[^>]*>/);
  });

  it("sends a tile to the first category whose name holds its name, else to the store's search for it", () => {
    for (const locale of ["ar", "en"] as const) {
      const html = draw(connectors(), locale);
      const wireless = DEMO.categories.find((c) => c.id === "demo-wireless")!;
      const car = DEMO.categories.find((c) => c.id === "demo-car-chargers")!;
      // «لاسلكي» / "Wireless" is in «شواحن لاسلكية» / "Wireless chargers"; «سيارة» / "Car" in «شواحن سيارة» / "Car chargers".
      expect(hrefOf(html, locale === "ar" ? "لاسلكي" : "Wireless"), locale).toMatch(new RegExp(`category=${wireless.id}\\b|/${wireless.id}\\b`));
      expect(hrefOf(html, locale === "ar" ? "سيارة" : "Car"), locale).toMatch(new RegExp(`category=${car.id}\\b|/${car.id}\\b`));
      // No category is named after USB-C: its tile searches the store for it, under the locale's own path.
      expect(hrefOf(html, "USB-C"), locale).toMatch(new RegExp(`^${locale === "en" ? "/en" : ""}/products\\?search=USB-C$`));
    }
    const html = draw(connectors(), "ar");
    expect(hrefOf(html, "حاسوب محمول")).toBe(`/products?search=${encodeURIComponent("حاسوب محمول").replace(/%20/g, "+")}`);
  });

  it("draws every shape and every device it offers", () => {
    for (const kind of CONNECTOR_KINDS) {
      const html = draw(connectors(), "en", { kind_1: kind, label_1: "Plug" });
      expect(COUNT(html, 'class="cn__svg"'), kind).toBe(CONNECTOR_TILES);
      expect(html, kind).toContain(`cn__tile--${kind}`);
    }
    for (const kind of DEVICE_KINDS) {
      const html = draw(connectors(), "en", { device_1: kind });
      expect(COUNT(html, 'class="cn__ico"'), kind).toBe(DEVICE_CHIPS);
    }
  });

  it("hides every part on its own, and draws nothing with neither a heading nor a tile", () => {
    const empty = { heading: "", line: "", ...Object.fromEntries(Array.from({ length: CONNECTOR_TILES }, (_, i) => [`label_${i + 1}`, ""])) };
    for (const locale of ["ar", "en"] as const) expect(draw(connectors(), locale, empty).trim()).toBe("");
    const noChips = draw(connectors(), "en", Object.fromEntries(Array.from({ length: DEVICE_CHIPS }, (_, i) => [`device_${i + 1}_label`, ""])));
    expect(noChips).not.toContain("cn__devices");
    expect(COUNT(noChips, 'class="cn__item"')).toBe(CONNECTOR_TILES);
    const bare = draw(connectors(), "en", { heading: "", line: "", devices_heading: "", label_2: "", line_1: "A small oval plug" });
    expect(bare).not.toContain("cn__head");
    expect(bare).not.toContain("cn__dev-title");
    expect(bare).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
    expect(COUNT(bare, 'class="cn__item"')).toBe(CONNECTOR_TILES - 1);
    expect(COUNT(bare, 'class="cn__line"')).toBe(1);
    // A store with no categories still gets every tile: each one searches.
    const noCats = draw(connectors(), "en", {}, "bare");
    expect(COUNT(noCats, 'class="cn__item"')).toBe(CONNECTOR_TILES);
    expect(noCats).toContain("?search=Wireless");
  });

  it("stays within the renderer's 40 settings and holds every setting the theme writes and binds", () => {
    expect(composedSchema().settings.length).toBeLessThanOrEqual(40);
    const ids = new Set(schema().settings.map((def) => def.id));
    for (const key of Object.keys(BIND).filter((k) => k.startsWith("connectors."))) expect(ids.has(key.split(".")[1]!), key).toBe(true);
    const placed = HOME.find((s) => "id" in s && s.id === "wamda-connectors") as unknown as { componentTree: { children: { props: { settings: Record<string, unknown> } }[] }[] };
    for (const id of Object.keys(placed.componentTree[0]!.children[0]!.props.settings)) expect(ids.has(id) || id.startsWith("motion_") || id.startsWith("section_"), id).toBe(true);
  });

  it("has every label and text default in both languages, and its defaults name the five common connectors", () => {
    expect(schema().name.ar && schema().name.en).toBeTruthy();
    for (const def of schema().settings) {
      expect(def.label.ar && def.label.en, def.id).toBeTruthy();
      if (typeof def.default === "object" && def.default !== null && "ar" in def.default) {
        const { ar, en } = def.default as { ar: string; en: string };
        expect(!ar === !en, def.id).toBe(true);
      }
    }
    const byId = (id: string) => schema().settings.find((def) => def.id === id)!;
    expect([1, 2, 3, 4, 5].map((n) => byId(`kind_${n}`).default)).toEqual(["usb-c", "lightning", "micro-usb", "usb-a", "wireless"]);
    expect([1, 2, 3, 4].map((n) => byId(`device_${n}`).default)).toEqual(["phone", "tablet", "laptop", "car"]);
    expect(byId("categories").default).toEqual({ source: "all", limit: 24 });
  });

  it("offers entrance motion only", () => {
    const motionIds = composedSchema().settings.map((def) => def.id ?? "").filter((id) => id.startsWith("motion_"));
    expect(motionIds).toEqual(["motion_entrance"]);
  });
});
