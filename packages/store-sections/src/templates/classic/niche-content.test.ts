/**
 * Tallaby Classic with a niche pack (ROADMAP F-139, `./niche-content.ts`).
 *
 * 1. Guards: without a pack Classic builds exactly its captured output.
 *    v10 (element trees) was captured into `__fixtures__/tallaby-classic.v10.json`
 *    BEFORE F-139; since v11 (Liquid page sections) that tree build lives on as
 *    the test-only `CLASSIC_TREE` (`../editions/__fixtures__/classic-tree.fixture.ts`)
 *    and must still build v10's output byte for byte. v11 was captured into
 *    `__fixtures__/tallaby-classic.v11.json` when it was written. Never edit a
 *    fixture to make this pass: a deliberate Classic redesign bumps its version
 *    and captures a new one (owner approval, CLAUDE.md rule 12).
 * 2. Every registered pack: Classic with it builds and validates, keeps the
 *    same sections, node types, blocks and design system, changes only the
 *    trade slots (text and photos), writes both languages, shows no other
 *    pack's photo and no offer words.
 */
import { describe, expect, it } from "vitest";
import type { CodeNodeProps } from "../../code/code-node";
import type { SectionInstance } from "../../config/schema";
import { validateSiteConfig } from "../../config/validate";
import { EDITIONS } from "../editions";
import { CLASSIC_TREE } from "../editions/__fixtures__/classic-tree.fixture";
import { builtOutput, firstDifference } from "../editions/look-output.test-utils";
import type { Edition } from "../editions/types";
import { OFFER_COPY } from "../no-discounts";
import { isLiquidSection } from "../_liquid";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { TemplateDefinition } from "../types";
import { CLASSIC, classicConfig } from "./index";
import { classicConfigWithEdition, classicWithEdition } from "./niche-content";

type Node = { type: string; props?: Record<string, unknown>; children?: Node[] };

function expectCaptured(template: TemplateDefinition) {
  const fixture = join(__dirname, "__fixtures__", `${template.key}.v${template.version}.json`);
  const expected = readFileSync(fixture, "utf8").trim();
  const actual = builtOutput(template);
  if (actual !== expected) expect.fail(`Classic v${template.version} changed. First difference: ${firstDifference(JSON.parse(expected), JSON.parse(actual))}`);
  expect(actual).toBe(expected);
}

describe("Tallaby Classic without a niche", () => {
  it("builds exactly its captured output", () => expectCaptured(CLASSIC));

  it("keeps v10's element-tree build as the test-only tree fixture, byte for byte", () => {
    expect(CLASSIC_TREE.version).toBe(10);
    expectCaptured(CLASSIC_TREE);
  });
});

/** Every photo URL a pack holds (its art-directed photos and its demo catalog). */
function packPhotos(edition: Edition): Set<string> {
  const found = new Set<string>();
  const walk = (value: unknown) => {
    if (typeof value === "string") {
      if (/^https?:\/\//.test(value)) found.add(value);
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(edition.photos);
  walk(edition.demo);
  return found;
}

const sectionsOf = (config: ReturnType<typeof classicConfig>): { s: SectionInstance; at: string }[] => [
  ...config.pages.flatMap((page) => page.content.sections.map((s) => ({ s, at: `${page.slug}#${s.id}` }))),
  ...(config.header ? [{ s: config.header, at: "header" }] : []),
  ...(config.footer ? [{ s: config.footer, at: "footer" }] : []),
];

/** Each tree node of a config with its path, in tree order (Liquid sections are compared by their settings). */
function nodes(config: ReturnType<typeof classicConfig>): { path: string; node: Node }[] {
  const out: { path: string; node: Node }[] = [];
  const walk = (list: readonly Node[] | undefined, path: string) =>
    (list ?? []).forEach((node, i) => {
      out.push({ path: `${path}/${i}:${node.type}`, node });
      walk(node.children, `${path}/${i}`);
    });
  for (const { s, at } of sectionsOf(config)) if (!isLiquidSection(s)) walk((s as unknown as { componentTree?: Node[] }).componentTree, at);
  return out;
}

/** Every setting value of every Liquid section (and of its blocks), by path. */
function liquidValues(config: ReturnType<typeof classicConfig>): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const { s, at } of sectionsOf(config)) {
    if (!isLiquidSection(s)) continue;
    const props = s.componentTree![0]!.children[0]!.props as CodeNodeProps;
    out.set(`${at}:source`, [props.source, props.css, props.schema]);
    for (const [key, value] of Object.entries(props.settings)) out.set(`${at}:${key}`, value);
    for (const block of props.blocks) {
      out.set(`${at}:${block.id}:type`, block.type);
      for (const [key, value] of Object.entries(block.settings)) out.set(`${at}:${block.id}.${key}`, value);
    }
  }
  return out;
}

const TEXT_KEYS = ["text", "label", "alt"] as const;
/** The Liquid settings a pack may write (`./niche-content.ts`), as `<section id>:<block id.>setting`. */
const LIQUID_SLOTS = [
  /^home#tallaby-classic-hero:slide-[123]\.(image|image_alt)$/,
  /^home#tallaby-classic-hero:slide-1\.(eyebrow|heading|line|button)$/,
  /^home#tallaby-classic-collections:heading$/,
  /^about#tallaby-classic-about-header:line$/,
];

describe.each(EDITIONS.map((edition) => [edition.niche, edition] as const))("Tallaby Classic with the %s pack", (_niche, edition) => {
  const plain = classicConfig();
  const withPack = classicWithEdition(CLASSIC, edition).config();

  it("builds a valid site and leaves Classic's own output untouched", () => {
    expect(validateSiteConfig(withPack).success).toBe(true);
    expect(JSON.stringify(classicConfigWithEdition(plain, edition))).toBe(JSON.stringify(withPack));
    expect(JSON.stringify(plain)).toBe(JSON.stringify(classicConfig()));
  });

  it("keeps Classic's design: design system, pages, sections, node types, blocks and code", () => {
    expect(withPack.designSystem).toEqual(plain.designSystem);
    expect(withPack.settings).toEqual(plain.settings);
    expect(withPack.pages.map((p) => [p.slug, p.seo, p.content.sections.map((s) => s.id)])).toEqual(plain.pages.map((p) => [p.slug, p.seo, p.content.sections.map((s) => s.id)]));
    expect(nodes(withPack).map((n) => n.path)).toEqual(nodes(plain).map((n) => n.path));
    const before = liquidValues(plain);
    const after = liquidValues(withPack);
    expect([...after.keys()]).toEqual([...before.keys()]);
    for (const [path, value] of after) if (path.endsWith(":source") || path.endsWith(":type")) expect(value, path).toEqual(before.get(path));
  });

  it("changes only text and photos, in both languages, with no offer words and only this pack's photos", () => {
    const own = packPhotos(edition);
    const others = new Set(EDITIONS.filter((e) => e !== edition).flatMap((e) => [...packPhotos(e)]));
    const photoOk = (src: string, where: string) => {
      expect(own.has(src), `${where}: ${src} is not a ${edition.niche} photo`).toBe(true);
      expect(others.has(src), `${where}: ${src} belongs to another pack`).toBe(false);
    };
    const textOk = (ar: string, en: string, where: string) => {
      expect(ar.trim(), `${where}: empty Arabic`).not.toBe("");
      expect(en.trim(), `${where}: empty English`).not.toBe("");
      expect(/[؀-ۿ]/.test(ar), `${where}: no Arabic in "${ar}"`).toBe(true);
      expect(OFFER_COPY.test(ar) || OFFER_COPY.test(en), `${where}: offer words in "${ar}" / "${en}"`).toBe(false);
    };
    let changed = 0;

    const before = nodes(plain);
    nodes(withPack).forEach(({ path, node }, i) => {
      const was = before[i]!.node;
      const { props = {} } = node;
      const wasProps = was.props ?? {};
      for (const key of new Set([...Object.keys(props), ...Object.keys(wasProps)])) {
        if (JSON.stringify(props[key]) === JSON.stringify(wasProps[key])) continue;
        expect(["src", "translations", ...TEXT_KEYS], `${path}: ${key} changed`).toContain(key);
        if (key === "src") photoOk(String(props.src), path);
        if ((TEXT_KEYS as readonly string[]).includes(key)) {
          changed += 1;
          textOk(String(props[key] ?? ""), String((props.translations as Record<string, Record<string, unknown>> | undefined)?.en?.[key] ?? ""), `${path}.${key}`);
        }
      }
    });

    const plainValues = liquidValues(plain);
    for (const [path, value] of liquidValues(withPack)) {
      if (JSON.stringify(value) === JSON.stringify(plainValues.get(path))) continue;
      expect(LIQUID_SLOTS.some((slot) => slot.test(path)), `${path} changed`).toBe(true);
      if (path.endsWith(".image")) photoOk(String(value), path);
      else {
        changed += 1;
        const text = value as { ar: string; en: string };
        textOk(text.ar, text.en, path);
      }
    }
    // Hero (eyebrow, title, line, button, three alts), footer tagline, About line; the categories title and the search box when the pack has its own.
    expect(changed).toBeGreaterThanOrEqual(8);
  });
});
