/**
 * The shared section style settings (`./section-style.ts`): at their defaults
 * every library entry draws exactly what it drew without them; otherwise the
 * wrapper carries the classes and the scoped CSS; every body section has the
 * settings and the header, footer and popups don't; the dark tone stays
 * readable on every Liquid theme's palette.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../code/section-file";
import { parseSectionSchema } from "../../code/section-schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidConfig } from "../_liquid";
import { CODE_TEMPLATES } from "../catalog";
import { composeSection, kitSections, type KitBlock, type KitSection } from "./compose";
import { LIQUID_LIBRARY } from "./library";
import { DARK_MIX, SECTION_STYLE_IDS, SPACE_VALUES } from "./section-style";
import { footerSection, FOOTER_VARIANTS } from "./sections/footer";
import { headerSection, HEADER_VARIANTS } from "./sections/header";
import { heroSplit } from "./sections/hero-split";
import { popup } from "./sections/popup";
import { promises } from "./sections/promises";
import { collectionGrid } from "./sections/collection-grid";

const styled = kitSections("t");
const plain = kitSections("t", { sectionStyle: false });

function draw(place: typeof styled, section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: readonly KitBlock[] = [], empty = false) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, empty ? "bare" : "full"), empty);
}

/** The composed stylesheet, before the storefront scopes it. */
const cssOf = (section: KitSection): string => splitSectionFile(composeSection(section)).css;

const settingIds = (section: KitSection): string[] => {
  const { schema } = parseSectionSchema(splitSectionFile(composeSection(section)).schema);
  return (schema?.settings ?? []).flatMap((def) => (def.id ? [def.id] : []));
};

describe("defaults draw exactly what the section drew before", () => {
  it.each(LIQUID_LIBRARY.map((entry) => [entry.id, entry] as const))("%s", (_id, entry) => {
    for (const [locale, empty] of [["ar", false], ["en", true]] as const) {
      const before = draw(plain, entry.make(), locale, entry.settings, entry.blocks, empty);
      const after = draw(styled, entry.make(), locale, entry.settings, entry.blocks, empty);
      expect(after.html).toBe(before.html);
      expect(after.html).not.toContain('class="sx');
      expect(after.cssIssues).toEqual([]);
    }
  });
});

describe("a style other than the default", () => {
  it("wraps the section in the wrapper with its classes", () => {
    const { html, cssIssues } = draw(styled, promises(), "en", { section_tone: "dark", section_space: "small", section_width: "full" });
    const css = cssOf(promises());
    expect(html).toMatch(/<div class="sx sx--t-dark sx--sp sx--sp-small sx--w-full"><section class="pm"/);
    expect(html.trimEnd()).toMatch(/<\/section><\/div><\/div>$/); // the wrapper, then the code node
    expect(cssIssues).toEqual([]);
    expect(css).toContain("--sf-paper:var(--sxi);--sf-ink:var(--sxp)");
    expect(css).toContain(".sx--sp-small{--sxy:clamp(16px,2vw,28px)}");
    expect(css).toContain(".sx.sx--sp .wrap{padding-block:var(--sxy)}");
    expect(css).toContain(".sx.sx--w-full .wrap{max-inline-size:none}");
  });

  it("gives a boxed section on the page colour the soft surface, so the panel shows", () => {
    expect(draw(styled, promises(), "ar", { section_width: "boxed" }).html).toContain('<div class="sx sx--t-alt sx--w-boxed">');
    expect(draw(styled, promises(), "ar", { section_width: "boxed", section_tone: "dark" }).html).toContain('<div class="sx sx--t-dark sx--w-boxed">');
  });

  it("puts every space value on the section's own containers", () => {
    const css = cssOf(collectionGrid());
    for (const [name, value] of Object.entries(SPACE_VALUES)) expect(css).toContain(`.sx--sp-${name}{--sxy:${value.replace(/, /g, ",")}}`);
    expect(css).toContain(".sx.sx--sp .cg__top{padding-block-start:var(--sxy)}");
    expect(css).toContain(".sx.sx--sp .cg__list{padding-block-end:var(--sxy)}");
  });

  it("ignores a value the schema doesn't list", () => {
    expect(draw(styled, promises(), "en", { section_tone: "neon", section_space: "huge" }).html).not.toContain('class="sx');
  });
});

describe("what the shared style costs a section file", () => {
  // The per-section "well under N KB" guards measure each section's own code; this caps what every one gains.
  it.each(LIQUID_LIBRARY.map((entry) => [entry.id, entry] as const))("%s gains at most 4 KB, 1 KB of it CSS", (_id, entry) => {
    const bytes = (text: string) => Buffer.byteLength(text, "utf8");
    const own = composeSection(entry.make(), { sectionStyle: false });
    // The style alone (the Motion group has its own cost guard, `section-motion.test.ts`).
    const full = composeSection(entry.make(), { sectionMotion: false });
    expect(bytes(full) - bytes(own)).toBeLessThanOrEqual(4 * 1024);
    expect(bytes(splitSectionFile(full).css) - bytes(splitSectionFile(own).css)).toBeLessThanOrEqual(1024);
  });
});

describe("which sections take the settings", () => {
  it("every library section has them (a hero the background only), fixed sections none", () => {
    for (const entry of LIQUID_LIBRARY) {
      const ids = settingIds(entry.make());
      // Heroes keep their own height; the scrolling words already run the full width.
      const expected = entry.category === "hero" ? ["section_tone"] : entry.kit === "text-marquee" ? ["section_tone", "section_space"] : [...SECTION_STYLE_IDS];
      const shown = ["popups", "bottom-nav"].includes(entry.category) ? [] : expected;
      for (const id of SECTION_STYLE_IDS) expect(ids.includes(id), `${entry.id} ${id}`).toBe(shown.includes(id));
    }
  });

  it("the header, the footer and popups don't", () => {
    const chrome = [...HEADER_VARIANTS.map(headerSection), ...FOOTER_VARIANTS.map(footerSection), popup()];
    for (const section of chrome) for (const id of SECTION_STYLE_IDS) expect(settingIds(section)).not.toContain(id);
  });

  it("a hero without a .wrap still takes the background", () => {
    expect(settingIds(heroSplit())).toContain("section_tone");
  });
});

// ---------------------------------------------------------------- contrast

const rgb = (hex: string): [number, number, number] => {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
/** `color-mix(in srgb, a share%, b)`: a straight mix of the encoded channels. */
const mix = (a: string, share: number, b: string): string => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((c, i) => Math.round((c * share + y[i]! * (100 - share)) / 100).toString(16).padStart(2, "0")).join("")}`;
};

describe("the dark tone stays readable on every Liquid theme", () => {
  const themes = CODE_TEMPLATES.filter((t) => isLiquidConfig(t.config()));

  it("covers the Liquid themes", () => expect(themes.length).toBeGreaterThan(10));

  it.each(themes.map((t) => [t.key, t] as const))("%s", (_key, template) => {
    const colors = template.config().designSystem.colors;
    const ink = colors.foreground!;
    const paper = colors.background!;
    const brand = colors.primary!;
    // The band is the theme's ink; text is its paper.
    const bg = ink;
    const text = paper;
    const muted = mix(paper, DARK_MIX.muted, ink);
    const shelf = mix(paper, DARK_MIX.shelf, ink);
    const brandTint = mix(brand, DARK_MIX.brand, paper);
    expect(contrastRatio(text, bg), "text").toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(muted, bg), "muted text").toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(text, shelf), "text on the soft band").toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(brandTint, bg), "brand-coloured text").toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(bg, brandTint), "button text").toBeGreaterThanOrEqual(4.5);
  });
});
