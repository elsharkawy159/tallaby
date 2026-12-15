/**
 * The features and statistics kit sections of the Liquid library (F-146f):
 * every `select` option draws its own class, an empty section draws nothing,
 * a block with nothing to show is skipped, the figures are only ever the
 * seller's, and count-up uses the renderer's own marks.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { features } from "./features";
import { stats } from "./stats";

const place = kitSections("t");
const IMG = "https://cdn.example.com/a.jpg";

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, "bare"), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const HEAD = { eyebrow: "Why us", heading: "Shop with us", line: "A line.", button: "All products", link: "/products", image: IMG, image_alt: "Products" };
const POINTS: KitBlock[] = [
  { type: "feature", settings: { icon: "truck", title: "Clear details", line: "Photos and sizes." } },
  { type: "feature", settings: { icon: "tag", title: "Clear prices", line: "On every product." } },
  { type: "feature", settings: { icon: "chat", title: "Contact us", line: "Any question." } },
  { type: "feature", settings: { icon: "nope", title: "Easy ordering", line: "From your phone." } },
];
const FIGURES: KitBlock[] = [
  { type: "stat", settings: { value: "24/7", label: "Shop any time", percent: 80 } },
  { type: "stat", settings: { value: "3", label: "Steps to order", percent: 40 } },
  { type: "stat", settings: { value: "100%", label: "Clear prices", percent: 100 } },
];

const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["features", features, "layout", "ft--", HEAD, POINTS],
  ["features", features, "marker", "ft--m-", HEAD, POINTS],
  ["features", features, "icon_style", "ft--i-", HEAD, POINTS],
  ["features", features, "tone", "ft--tone-", HEAD, POINTS],
  ["features", features, "align", "ft--align-", HEAD, POINTS],
  ["stats", stats, "layout", "st--", HEAD, FIGURES],
  ["stats", stats, "tone", "st--tone-", HEAD, FIGURES],
  ["stats", stats, "align", "st--align-", HEAD, FIGURES],
];

describe.each(SELECTS)("%s %s", (_name, make, id, prefix, settings, blocks) => {
  it.each(["ar", "en"] as const)("draws a class for every option in %s", (locale) => {
    for (const value of optionsOf(make(), id)) {
      const { html, cssIssues } = draw(make(), locale, { ...settings, [id]: value }, blocks);
      expect(html, `${id}=${value}`).toContain(`${prefix}${value}`);
      expect(html, `${id}=${value}`).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<h[123][^>]*>\s*<\/h[123]>/);
    }
  });
});

const ALL: [string, () => KitSection, KitBlock[]][] = [
  ["features", features, POINTS],
  ["stats", stats, FIGURES],
];

const cleared = (section: KitSection): Record<string, unknown> =>
  Object.fromEntries(
    (section.schema.settings as { id?: string; type: string }[])
      .filter((d) => d.id && ["text", "textarea", "url", "image_picker"].includes(d.type))
      .map((d) => [d.id!, ""]),
  );

describe.each(ALL)("%s", (_name, make, blocks) => {
  it("composes within the limits", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(make(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it.each(["ar", "en"] as const)("draws nothing with every setting cleared and no blocks, in %s", (locale) => {
    expect(draw(make(), locale, cleared(make()), [], true).html.trim()).toBe("");
  });

  it.each(["ar", "en"] as const)("draws nothing with a heading but no blocks, in %s", (locale) => {
    expect(draw(make(), locale, HEAD, []).html.trim()).toBe("");
  });

  it.each(["ar", "en"] as const)("draws the blocks with every setting cleared, with no empty heading, in %s", (locale) => {
    const html = draw(make(), locale, cleared(make()), blocks).html;
    expect(html).not.toBe("");
    expect(html).not.toMatch(/<h[123][^>]*>\s*<\/h[123]>/);
    expect(html).not.toContain("<header");
    expect(html).not.toMatch(/<img/);
    expect(html).not.toMatch(/<a [^>]*href=""/);
  });

  it("uses logical properties only, and no capitals or letter-spacing", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    expect(css.replace(/^[\s\S]*?\.(ft|st) \{/, "")).not.toMatch(/text-transform|letter-spacing/);
  });

  it("honours reduced motion", () => {
    expect(composeSection(make())).toMatch(/prefers-reduced-motion|data-sf-count/);
  });
});

describe("features", () => {
  it("skips a point with nothing to show and draws one item per point", () => {
    const html = draw(features(), "en", HEAD, [...POINTS, { type: "feature", settings: { icon: "box", title: "", line: "" } }]).html;
    expect(html.match(/class="ft__item"/g)).toHaveLength(4);
  });

  it("marks every point's texts with their block ids", () => {
    const html = draw(features(), "en", HEAD, POINTS).html;
    expect(html).toContain('data-setting="feature-1.title"');
    expect(html).toContain('data-setting="feature-4.line"');
    expect(html).toContain('data-setting="heading"');
  });

  it("splits the points around the photo in orbit, and falls back to a list without it", () => {
    const orbit = draw(features(), "en", { ...HEAD, layout: "orbit", marker: "number" }, POINTS).html;
    expect(orbit.match(/class="ft__item ft__item--a"/g)).toHaveLength(2);
    expect(orbit.match(/class="ft__item ft__item--b"/g)).toHaveLength(2);
    expect(orbit).toMatch(/ft__item--a[\s\S]*ft__item--a[\s\S]*class="ft__circle"[\s\S]*ft__item--b/);
    expect(orbit).toContain("--ft-half: 2");
    const odd = draw(features(), "en", { ...HEAD, layout: "orbit" }, POINTS.slice(0, 3)).html;
    expect(odd.match(/ft__item--a"/g)).toHaveLength(2);
    expect(odd.match(/ft__item--b"/g)).toHaveLength(1);
    expect(draw(features(), "en", { ...HEAD, layout: "orbit" }, POINTS.slice(0, 1)).html).not.toContain("ft__circle");
    const bare = draw(features(), "en", { ...HEAD, layout: "orbit", image: "" }, POINTS).html;
    expect(bare).not.toContain("ft__circle");
    expect(bare).toContain("ft--noimg");
    expect(bare.match(/class="ft__item"/g)).toHaveLength(4);
  });

  it("puts the heading and button in the brand tile in bento", () => {
    const html = draw(features(), "en", { ...HEAD, layout: "bento" }, POINTS).html;
    expect(html).toMatch(/<li class="ft__tile">[\s\S]*Shop with us[\s\S]*All products/);
  });

  it("falls back to a tick for an unknown icon, and draws no mark with marker none", () => {
    expect(draw(features(), "en", { ...HEAD, marker: "icon" }, POINTS.slice(3)).html).toContain("ft__icon");
    expect(draw(features(), "en", { ...HEAD, marker: "none" }, POINTS).html).not.toContain("ft__mark");
  });

  it("numbers the points in the page's digits", () => {
    expect(features().css).toContain("counter(ft, arabic-indic)");
  });
});

describe("stats", () => {
  it("shows only the seller's figures, and skips an empty one", () => {
    const html = draw(stats(), "en", HEAD, [...FIGURES, { type: "stat", settings: { value: "", label: "" } }]).html;
    expect(html.match(/class="st__item"/g)).toHaveLength(3);
    expect(html).toContain("24/7");
    expect(html).toContain('data-setting="stat-2.value"');
  });

  it("counts up with the renderer's marks only when asked", () => {
    expect(draw(stats(), "en", { ...HEAD, count_up: true }, FIGURES).html).toContain("data-sf-count-live");
    expect(draw(stats(), "en", { ...HEAD, count_up: false }, FIGURES).html).not.toContain("data-sf-count");
  });

  it("draws bars at the stat's percent, capped at 100", () => {
    const html = draw(stats(), "en", { ...HEAD, layout: "bars" }, [...FIGURES, { type: "stat", settings: { value: "x", label: "y", percent: 140 } }]).html;
    expect(html).toContain("inline-size: 80%");
    expect(html).toContain("inline-size: 40%");
    expect(html).not.toContain("140%");
  });

  it("writes one sentence with the values highlighted", () => {
    const html = draw(stats(), "ar", { layout: "sentence", sentence_end: "خطوات." }, [
      { type: "stat", settings: { label: "تسوّق من الموقع", value: "٢٤/٧" } },
      { type: "stat", settings: { label: "وأكمل طلبك في", value: "٣" } },
    ]).html;
    expect(html).toMatch(/<h2 class="st__sentence">[\s\S]*تسوّق من الموقع[\s\S]*st__mark[\s\S]*٢٤\/٧[\s\S]*خطوات\./);
  });

  it("draws the photo only in the photo layout", () => {
    expect(draw(stats(), "en", { ...HEAD, layout: "photo" }, FIGURES).html).toContain("st__media");
    expect(draw(stats(), "en", { ...HEAD, layout: "split" }, FIGURES).html).not.toContain("st__media");
  });
});
