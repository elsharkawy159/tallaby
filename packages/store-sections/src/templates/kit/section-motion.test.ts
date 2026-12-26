/**
 * The shared section motion (`./section-motion.ts`): at their defaults every
 * kit section and library entry draws exactly what it drew without the motion
 * step; each entrance and scroll value prints its marks inside the motion v2
 * scope and survives the cleaner; the kit's load-time keyframes are off inside
 * the scope; header, footer and popups get no settings; a theme's motion level
 * writes the level table's settings.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../code/section-file";
import { parseSectionSchema } from "../../code/section-schema";
import { CODE_REVEALS, CODE_SCROLL_EFFECTS } from "../../code/code-actions";
import type { SectionInstance, SiteConfig } from "../../config/schema";
import type { CodeNodeProps } from "../../code/code-node";
import { CODE_TEMPLATES } from "../catalog";
import { composeSection, kitSections, type KitBlock, type KitSection } from "./compose";
import { FIXTURE_SPEC, FIXTURE_THEME, fixtureSpec } from "./__fixtures__/theme.fixture";
import { LIQUID_LIBRARY } from "./library";
import {
  ENTRANCE_REVEALS,
  MOTION_ENTRANCES,
  MOTION_LEVEL_RULES,
  MOTION_SCROLLS,
  SECTION_MOTION_IDS,
} from "./section-motion";
import { aboutPage } from "./sections/about-page";
import { contactPage } from "./sections/contact-page";
import { faqPage } from "./sections/faq-page";
import { footerSection, FOOTER_VARIANTS } from "./sections/footer";
import { headerSection, HEADER_VARIANTS } from "./sections/header";
import { heroFull } from "./sections/hero-full";
import { heroSplit } from "./sections/hero-split";
import { popup } from "./sections/popup";
import { story } from "./sections/story";
import { hasMotionPlaceholder } from "./snippets/motion-parts";
import { defineTheme } from "./theme";

const moved = kitSections("t");
const still = kitSections("t", { sectionMotion: false });

type Draw = { html: string; css: string; cssIssues: unknown[] };
function draw(place: typeof moved, section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: readonly KitBlock[] = [], empty = false): Draw {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, empty ? "bare" : "full"), empty);
}

const schemaOf = (section: KitSection, options = {}) => parseSectionSchema(splitSectionFile(composeSection(section, options)).schema).schema!;
const settingIds = (section: KitSection): string[] => schemaOf(section).settings.flatMap((def) => (def.id ? [def.id] : []));
const optionsOf = (section: KitSection, id: string): string[] =>
  ((schemaOf(section).settings.find((def) => def.id === id) as { options?: { value: string }[] } | undefined)?.options ?? []).map((o) => o.value);

/** Every kit body section the library does not list (the content pages), with library entries' presets. */
const SECTIONS: { id: string; make: () => KitSection; settings?: Record<string, unknown>; blocks?: readonly KitBlock[] }[] = [
  ...LIQUID_LIBRARY.map((entry) => ({ id: entry.id, make: entry.make, settings: entry.settings, blocks: entry.blocks })),
  { id: "about-page", make: aboutPage },
  { id: "contact-page", make: contactPage },
  { id: "faq-page", make: faqPage },
];

const CASES = [["ar", false], ["en", false], ["ar", true], ["en", true]] as const;

describe("defaults draw exactly what the section drew without motion", () => {
  it.each(SECTIONS.map((s) => [s.id, s] as const))("%s", (_id, s) => {
    for (const [locale, empty] of CASES) {
      const before = draw(still, s.make(), locale, s.settings, s.blocks, empty);
      const after = draw(moved, s.make(), locale, s.settings, s.blocks, empty);
      expect(after.html, `${locale} ${empty ? "empty" : "full"}`).toBe(before.html);
      expect(after.html).not.toContain("data-tl-motion");
    }
  });

  it("no placeholder is left in any composed file, with or without motion", () => {
    for (const s of SECTIONS) {
      for (const options of [{}, { sectionMotion: false }, { sectionStyle: false }]) expect(hasMotionPlaceholder(composeSection(s.make(), options)), s.id).toBe(false);
    }
  });

  it("without motion (Tallaby Classic's path) a file has no motion Liquid, CSS or settings", () => {
    for (const s of SECTIONS) {
      const file = composeSection(s.make(), { sectionStyle: false });
      expect(file, s.id).not.toMatch(/mo_|class="mo"|\.mo[ {]|motion_entrance|motion_scroll/);
    }
  });
});

const isMotionSection = (s: (typeof SECTIONS)[number]) => settingIds(s.make()).includes("motion_entrance");

describe("each entrance", () => {
  const withMotion = SECTIONS.filter(isMotionSection);

  it("most body sections take it", () => expect(withMotion.length / SECTIONS.length).toBeGreaterThan(0.9));

  it.each(withMotion.map((s) => [s.id, s] as const))("%s", (_id, s) => {
    const words = optionsOf(s.make(), "motion_entrance").includes("words");
    const base = draw(still, s.make(), "en", s.settings, s.blocks);
    for (const entrance of MOTION_ENTRANCES.filter((e) => e !== "none" && (e !== "words" || words))) {
      const { html, cssIssues } = draw(moved, s.make(), "en", { ...s.settings, motion_entrance: entrance }, s.blocks);
      expect(cssIssues).toEqual([]);
      expect(html, entrance).toContain('<div data-tl-motion="2" class="mo">');
      const reveals = [...html.matchAll(/ data-reveal="([^"]+)"/g)].map((m) => m[1]!);
      const allowed = new Set(Object.values(ENTRANCE_REVEALS[entrance as Exclude<typeof entrance, "none">]));
      for (const value of reveals) {
        expect(allowed.has(value), `${entrance}: ${value}`).toBe(true);
        expect(CODE_REVEALS as readonly string[]).toContain(value);
      }
      // A section that draws nothing keeps its (empty) scope, as the Section style wrapper does.
      if (!base.html) {
        expect(html).toBe('<div data-node-id="n_code" class="code-node"><div data-tl-motion="2" class="mo"></div></div>');
        continue;
      }
      // Nothing else changes: removing the scope, the reveals and the word spans gives the plain build.
      const stripped = html
        .replace('<div data-tl-motion="2" class="mo">', "")
        .replace(/<\/div>(<\/div>)$/, "$1")
        .replace(/ data-reveal="[^"]+"/g, "")
        .replace(/<span data-w style="--i: \d+">([^<]*)<\/span>/g, "$1");
      expect(stripped.trimEnd(), entrance).toBe(base.html.trimEnd());
    }
  });

  it("splits a heading into words, never into letters, and keeps Arabic words whole", () => {
    const { html } = draw(moved, heroSplit(), "ar", { motion_entrance: "words", heading: { ar: "كل يوم بأسلوبك", en: "Every day" } });
    expect(html).toContain('data-reveal="words"><span data-w style="--i: 0">كل</span> <span data-w style="--i: 1">يوم</span> <span data-w style="--i: 2">بأسلوبك</span></h1>');
  });

  it("shows a long heading whole", () => {
    const heading = Array.from({ length: 30 }, (_, i) => `w${i}`).join(" ");
    const { html } = draw(moved, heroSplit(), "en", { motion_entrance: "words", heading: { ar: heading, en: heading } });
    expect(html).toContain(`data-reveal="words">${heading}</h1>`);
  });
});

describe("on scroll", () => {
  it("offers only what a section declares and draws", () => {
    expect(optionsOf(heroSplit(), "motion_scroll")).toEqual(["none", "parallax", "fade-exit"]);
    expect(optionsOf(heroFull(), "motion_scroll")).toEqual(["none", "parallax", "zoom", "fade-exit"]);
    expect(optionsOf(story(), "motion_scroll")).toEqual(["none", "parallax"]);
    // A section that declares nothing has no scroll setting.
    for (const s of SECTIONS) {
      const options = optionsOf(s.make(), "motion_scroll");
      for (const value of options) expect(MOTION_SCROLLS as readonly string[]).toContain(value);
      const spec = s.make().motion;
      if (options.length) expect(spec && spec.scroll?.length, s.id).toBeTruthy();
    }
  });

  const image = "https://cdn.example.com/a.jpg";
  it.each([
    ["hero-split parallax", heroSplit, { image, motion_scroll: "parallax" }, /<picture data-sf-frame><img [^>]*data-sf-scroll="parallax"/],
    ["hero-full zoom", heroFull, { image, motion_scroll: "zoom" }, /<picture data-sf-frame><img [^>]*data-sf-scroll="zoom"/],
    ["hero-split fade-exit", heroSplit, { image, motion_scroll: "fade-exit" }, /<section class="hr [^"]*"[^>]* data-sf-track><div class="hr__text" data-sf-scroll="fade-exit">/],
    ["story parallax", story, { image, motion_scroll: "parallax" }, /data-sf-frame><img [^>]*data-sf-scroll="parallax"/],
  ] as const)("%s", (_name, make, settings, pattern) => {
    const { html, cssIssues } = draw(moved, make(), "en", settings);
    expect(cssIssues).toEqual([]);
    expect(html).toContain('<div data-tl-motion="2" class="mo">');
    expect(html).toMatch(pattern);
    for (const [, value] of html.matchAll(/data-sf-scroll="([^"]+)"/g)) expect(CODE_SCROLL_EFFECTS as readonly string[]).toContain(value);
    // No reveal without an entrance.
    expect(html).not.toContain("data-reveal");
  });
});

describe("the kit's load-time keyframes", () => {
  it("are off inside the motion scope, and untouched without motion", () => {
    for (const s of SECTIONS) {
      const css = splitSectionFile(composeSection(s.make())).css;
      const plainCss = splitSectionFile(composeSection(s.make(), { sectionMotion: false })).css;
      for (const [, name] of plainCss.matchAll(/@keyframes ([a-z]+-rise)\b/g)) {
        if (!isMotionSection(s)) continue;
        // Every rule that runs a `*-rise` has a `.mo` twin that stops it.
        const runs = [...plainCss.matchAll(new RegExp(`([^{}]+)\\{[^{}]*animation: ${name}\\b`, "g"))].map((m) => m[1]!.trim());
        expect(runs.length, `${s.id} ${name}`).toBeGreaterThan(0);
        for (const sel of runs) expect(css, `${s.id}: ${sel}`).toContain(`.mo ${sel.replace(/:nth-child\([^)]*\)/, "")}`);
      }
      if (isMotionSection(s)) expect(css).toContain(".mo{display:contents}");
    }
  });
});

describe("which sections take the settings", () => {
  it("the header, the footer and popups don't", () => {
    for (const section of [...HEADER_VARIANTS.map(headerSection), ...FOOTER_VARIANTS.map(footerSection), popup()]) {
      for (const id of SECTION_MOTION_IDS) expect(settingIds(section)).not.toContain(id);
    }
  });

  it("the Motion group comes after the Section style group", () => {
    const ids = schemaOf(heroSplit()).settings.map((def) => def.id ?? (def as { content?: { en?: string } }).content?.en);
    expect(ids.slice(-3)).toEqual(["Motion", "motion_entrance", "motion_scroll"]);
    expect(ids.indexOf("Motion")).toBeGreaterThan(ids.indexOf("section_tone"));
  });

  it("costs a section file at most 8 KB, 256 bytes of it CSS", () => {
    const bytes = (text: string) => Buffer.byteLength(text, "utf8");
    for (const s of SECTIONS) {
      const own = composeSection(s.make(), { sectionMotion: false });
      const full = composeSection(s.make());
      expect(bytes(full) - bytes(own), s.id).toBeLessThanOrEqual(8 * 1024);
      expect(bytes(splitSectionFile(full).css) - bytes(splitSectionFile(own).css), s.id).toBeLessThanOrEqual(256);
    }
  });

  it("every library entry stays within the section limits with motion", () => {
    for (const s of SECTIONS) {
      const file = composeSection(s.make());
      expect(Buffer.byteLength(file, "utf8"), s.id).toBeLessThanOrEqual(64 * 1024);
      expect(schemaOf(s.make()).settings.filter((def) => def.id).length, s.id).toBeLessThanOrEqual(40);
    }
  });
});

// ---------------------------------------------------------------- theme levels

const codeProps = (section: SectionInstance) => section.componentTree![0]!.children[0]!.props as CodeNodeProps;
const isCode = (section: SectionInstance) => section.componentTree?.[0]?.children[0]?.type === "code";

/** Every Liquid section of a theme's config by "<page>/<local id>" (the chrome as "header"/"footer"). */
function liquidSettings(config: SiteConfig, key: string): Map<string, Record<string, unknown>> {
  const out = new Map<string, Record<string, unknown>>();
  for (const [name, s] of [["header", config.header], ["footer", config.footer]] as const) if (s && isCode(s)) out.set(name, codeProps(s).settings);
  for (const page of config.pages) for (const s of page.content.sections) if (s.id.startsWith(`${key}-`) && isCode(s)) out.set(`${page.slug}/${s.id.slice(key.length + 1)}`, codeProps(s).settings);
  return out;
}

describe("a theme's motion level", () => {
  it("the table", () => {
    const t = { first: false, media: false, scrolls: [], fullBleed: false, banner: false } as const;
    expect(MOTION_LEVEL_RULES.calm(t)).toEqual({ motion_entrance: "rise", motion_scroll: "none" });
    expect(MOTION_LEVEL_RULES.refined(t)).toEqual({ motion_entrance: "blur", motion_scroll: "none" });
    expect(MOTION_LEVEL_RULES.refined({ ...t, media: true })).toEqual({ motion_entrance: "reveal", motion_scroll: "none" });
    expect(MOTION_LEVEL_RULES.refined({ ...t, first: true, media: true, scrolls: ["parallax", "fade-exit"] })).toEqual({ motion_entrance: "none", motion_scroll: "parallax" });
    expect(MOTION_LEVEL_RULES.refined({ ...t, banner: true, media: true, scrolls: ["parallax"] })).toEqual({ motion_entrance: "reveal", motion_scroll: "parallax" });
    expect(MOTION_LEVEL_RULES.cinematic({ ...t, first: true, media: true, scrolls: ["parallax", "zoom", "fade-exit"], fullBleed: true })).toEqual({ motion_entrance: "none", motion_scroll: "fade-exit" });
    expect(MOTION_LEVEL_RULES.cinematic({ ...t, media: true, fullBleed: true, scrolls: ["parallax", "zoom"] })).toEqual({ motion_entrance: "reveal", motion_scroll: "zoom" });
    expect(MOTION_LEVEL_RULES.cinematic({ ...t, media: true })).toEqual({ motion_entrance: "reveal", motion_scroll: "none" });
  });

  it("the fixture theme (no level) writes no motion", () => {
    for (const [id, settings] of liquidSettings(FIXTURE_THEME.config(), FIXTURE_SPEC.key)) {
      expect(settings.motion_entrance ?? "none", id).toBe("none");
      expect(settings.motion_scroll ?? "none", id).toBe("none");
    }
  });

  it.each(["calm", "refined", "cinematic"] as const)("%s writes the table's settings on every kit body section, never the chrome", (level) => {
    const key = `test-motion-${level}`;
    const byId = liquidSettings(defineTheme({ ...fixtureSpec(key), motionLevel: level }).config(), key);
    expect(byId.get("header")?.motion_entrance).toBeUndefined();
    expect(byId.get("footer")?.motion_entrance).toBeUndefined();
    const hero = byId.get("home/hero")!;
    const story = byId.get("home/story")!;
    const promises = byId.get("home/promises")!;
    const about = byId.get("about/about")!;
    if (level === "calm") {
      expect([hero.motion_entrance, hero.motion_scroll, story.motion_entrance, story.motion_scroll, promises.motion_entrance]).toEqual(["rise", "none", "rise", "none", "rise"]);
      expect(about.motion_entrance).toBe("rise");
    } else {
      expect(hero.motion_entrance).toBe("none");
      expect(hero.motion_scroll).toBe(level === "cinematic" ? "fade-exit" : "parallax");
      expect([story.motion_entrance, story.motion_scroll]).toEqual(["reveal", "parallax"]);
      expect(promises.motion_entrance).toBe("blur");
      // Each page's first section is on screen at load: no entrance.
      expect(about.motion_entrance).toBe("none");
    }
    // Every body section with Motion settings got one.
    for (const [id, settings] of byId) if (id.includes("/") && "motion_entrance" in settings) expect(settings.motion_entrance, id).toBeDefined();
  });

  it("keeps the motion home.ts wrote", () => {
    const key = "test-motion-own";
    const spec = fixtureSpec(key);
    const own = kitSections(key)("hero", heroSplit(), { link: "/products", motion_entrance: "fade" });
    const byId = liquidSettings(defineTheme({ ...spec, motionLevel: "cinematic", home: [own, ...spec.home.slice(1)] }).config(), key);
    expect(byId.get("home/hero")).toMatchObject({ motion_entrance: "fade", motion_scroll: "none" });
    expect(byId.get("home/story")).toMatchObject({ motion_entrance: "reveal", motion_scroll: "parallax" });
  });

  // Motion levels are for new templates only (owner, 2026-12-16): the F-148i themes and those after them set one; every older template draws as before.
  const LEVELLED = new Set(["tabkha", "sakina", "idda", "nazafa", "mawja", "khayt", "alwan", "safi", "tiraz", "sibgha", "burum", "duha", "siyyan", "haffa", "khusla", "riwaq", "hindam", "anbar", "ghasool", "mirah", "ishara", "wamda", "ghilaf", "hibr", "buqja", "sinnara", "khuzama", "mahd", "razaz", "liwan", "kotshena"]);
  it("no template from before F-148i sets a level: they draw as before", () => {
    for (const template of CODE_TEMPLATES.filter((t) => !LEVELLED.has(t.key))) {
      for (const [id, settings] of liquidSettings(template.config(), template.key)) {
        expect(settings.motion_entrance ?? "none", `${template.key} ${id}`).toBe("none");
        expect(settings.motion_scroll ?? "none", `${template.key} ${id}`).toBe("none");
      }
    }
  });
});
