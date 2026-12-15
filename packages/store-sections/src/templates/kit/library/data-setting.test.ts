// @vitest-environment jsdom
/**
 * Click a text to its input (ROADMAP F-146d, spec §5.3): every text, image
 * and rich-text setting a kit section draws sits on (or in) an element that
 * carries `data-setting="<setting id>"`, or `data-setting="<block id>.<setting id>"`
 * inside a block loop, so the editor canvas can focus that setting's input.
 *
 * Each such setting gets a unique sentinel value; a setting whose sentinel
 * shows on the page (as text, or as an image source) must be inside an
 * element with its mark. Links and photo descriptions are never visible
 * elements of their own: a link is the `href` of the element its text marks,
 * a photo description the `alt` of the marked photo.
 */
import { describe, expect, it } from "vitest";
import type { CodeNodeProps } from "../../../code/code-node";
import { storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { parseSectionSchema, type SettingDef } from "../../../code/section-schema";
import type { SectionInstance } from "../../../config/schema";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { NOURA } from "../../noura";
import { kitSections, type KitBlock, type KitSection } from "../compose";
import { aboutPage } from "../sections/about-page";
import { contactPage } from "../sections/contact-page";
import { faqPage } from "../sections/faq-page";
import { FOOTER_VARIANTS, footerSection } from "../sections/footer";
import { HEADER_VARIANTS, headerSection } from "../sections/header";
import { LIQUID_LIBRARY, libraryEntryInstance } from "./index";

const TEXT_TYPES = new Set(["text", "textarea", "richtext", "inline_richtext"]);

/**
 * Settings that draw no element of their own, by `<kit or section>:<setting id>`
 * (block settings: `<kit>:<block type>.<setting id>`). Every line says why.
 */
// None so far: a link (`url`) is never checked, and a photo description shows only in an `alt`, so it never counts as shown.
const NOT_ELEMENTS = new Set<string>([]);

const textSentinel = (key: string) => `zq${key.replace(/[^a-z0-9]/gi, "")}zq`;
const imageSentinel = (key: string) => `https://images.example.com/${textSentinel(key)}.jpg`;

/** Gives every text and image setting (and block setting) a unique value it can be found by. */
function withSentinels(instance: SectionInstance): { instance: SectionInstance; expected: { mark: string; value: string; image: boolean; key: string }[] } {
  const copy = structuredClone(instance);
  const props = copy.componentTree![0]!.children[0]!.props as CodeNodeProps;
  const { schema } = parseSectionSchema(props.schema);
  const expected: { mark: string; value: string; image: boolean; key: string }[] = [];
  const fill = (defs: readonly SettingDef[], settings: Record<string, unknown>, prefix: string, keyPrefix: string) => {
    for (const def of defs) {
      if (!("id" in def) || !def.id) continue;
      const image = def.type === "image_picker";
      if (!image && !TEXT_TYPES.has(def.type)) continue;
      const mark = `${prefix}${def.id}`;
      const value = image ? imageSentinel(mark) : textSentinel(mark);
      settings[def.id] = value;
      expected.push({ mark, value: image ? textSentinel(mark) : value, image, key: `${keyPrefix}${def.id}` });
    }
  };
  fill(schema.settings, props.settings as Record<string, unknown>, "", "");
  for (const block of props.blocks ?? []) {
    const defs = schema.blocks.find((b) => b.type === block.type)?.settings ?? [];
    fill(defs, block.settings as Record<string, unknown>, `${block.id}.`, `${block.type}.`);
  }
  return { instance: copy, expected };
}

const drawsImage = (el: Element, token: string) => ["src", "srcset", "style"].some((name) => el.getAttribute(name)?.includes(token));

function unmarked(kit: string, instance: SectionInstance): string[] {
  const { instance: filled, expected } = withSentinels(instance);
  const node = filled.componentTree![0]!.children[0]!;
  const ctx = storeContext("ar", "full");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([filled], storeSectionRegistry, { codeSections: true }), NOURA.demo, "ar");
  const html = renderCodeHtml(node, ctx);
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const missing: string[] = [];
  for (const { mark, value, image, key } of expected) {
    if (NOT_ELEMENTS.has(`${kit}:${key}`)) continue;
    // Shown? Text in a text node, a photo as an image source or background.
    const shown = image ? [...doc.querySelectorAll("*")].some((el) => drawsImage(el, value)) : (doc.body.textContent ?? "").includes(value);
    if (!shown) continue;
    const marked = [...doc.querySelectorAll(`[data-setting="${mark}"]`)];
    const ok = marked.some((el) => (image ? [el, ...el.querySelectorAll("*")].some((inner) => drawsImage(inner, value)) : (el.textContent ?? "").includes(value)));
    if (!ok) missing.push(`${kit}:${key} (data-setting="${mark}")`);
  }
  return missing;
}

/** Menu links need a link, or they are not drawn. */
const LINKS: KitBlock[] = [{ type: "link", settings: { url: "/products" } }, { type: "link", settings: { url: "/about" } }];

const PAGES: [string, () => KitSection, KitBlock[]][] = [
  ["about-page", aboutPage, []],
  ["contact-page", contactPage, []],
  ["faq-page", faqPage, [{ type: "question" }, { type: "question" }]],
  ...HEADER_VARIANTS.map((v): [string, () => KitSection, KitBlock[]] => [`header-${v}`, () => headerSection(v), LINKS]),
  ...FOOTER_VARIANTS.map((v): [string, () => KitSection, KitBlock[]] => [`footer-${v}`, () => footerSection(v), LINKS]),
];

describe("data-setting marks", () => {
  it("every shown text and photo setting of every library entry carries its data-setting", () => {
    const missing = LIQUID_LIBRARY.flatMap((entry) => unmarked(entry.kit, libraryEntryInstance(entry, { id: `lib-${entry.id}`, defaultLocale: "ar" })).map((m) => `${entry.id} → ${m}`));
    expect(missing).toEqual([]);
  });

  it.each(PAGES)("the %s kit section marks its shown settings", (id, make, blocks) => {
    expect(unmarked(id, kitSections("t")(id, make(), {}, blocks))).toEqual([]);
  });

  it("the renderer keeps data-setting after cleaning", () => {
    const entry = LIQUID_LIBRARY.find((e) => e.id === "story-media-start")!;
    const instance = libraryEntryInstance(entry, { id: "s", defaultLocale: "ar" });
    const html = renderCodeHtml(instance.componentTree![0]!.children[0]!, storeContext("ar", "full"));
    expect(html).toContain('data-setting="heading"');
  });
});
