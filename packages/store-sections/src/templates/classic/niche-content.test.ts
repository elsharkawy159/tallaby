/**
 * Tallaby Classic with a niche pack (ROADMAP F-139, `./niche-content.ts`).
 *
 * 1. Guard: without a pack Classic builds exactly what it built before F-139.
 *    Its output was captured into `__fixtures__/tallaby-classic.v10.json`
 *    BEFORE any change (`builtOutput`, the look-guard format). Never edit that
 *    fixture to make this pass: a deliberate Classic redesign bumps its version
 *    and captures a new one (owner approval, CLAUDE.md rule 12).
 * 2. Every registered pack: Classic with it builds and validates, keeps the
 *    same sections, node types and design system, changes only text and
 *    photos, writes both languages, shows no other pack's photo and no offer
 *    words.
 */
import { describe, expect, it } from "vitest";
import { validateSiteConfig } from "../../config/validate";
import { EDITIONS } from "../editions";
import { builtOutput, firstDifference } from "../editions/look-output.test-utils";
import type { Edition } from "../editions/types";
import { OFFER_COPY } from "../no-discounts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CLASSIC, classicConfig } from "./index";
import { classicConfigWithEdition, classicWithEdition } from "./niche-content";

type Node = { type: string; props?: Record<string, unknown>; children?: Node[] };

describe("Tallaby Classic without a niche", () => {
  it("builds exactly its captured output", () => {
    const fixture = join(__dirname, "__fixtures__", `${CLASSIC.key}.v${CLASSIC.version}.json`);
    const expected = readFileSync(fixture, "utf8").trim();
    const actual = builtOutput(CLASSIC);
    if (actual !== expected) expect.fail(`Classic changed. First difference: ${firstDifference(JSON.parse(expected), JSON.parse(actual))}`);
    expect(actual).toBe(expected);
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

/** Each node of a config with its path, in tree order (sections of every page, header and footer). */
function nodes(config: ReturnType<typeof classicConfig>): { path: string; node: Node }[] {
  const out: { path: string; node: Node }[] = [];
  const walk = (list: readonly Node[] | undefined, path: string) =>
    (list ?? []).forEach((node, i) => {
      out.push({ path: `${path}/${i}:${node.type}`, node });
      walk(node.children, `${path}/${i}`);
    });
  const sections = [
    ...config.pages.flatMap((page) => page.content.sections.map((s) => ({ s, at: `${page.slug}#${s.id}` }))),
    ...(config.header ? [{ s: config.header, at: "header" }] : []),
    ...(config.footer ? [{ s: config.footer, at: "footer" }] : []),
  ];
  for (const { s, at } of sections) walk((s as unknown as { componentTree?: Node[] }).componentTree, at);
  return out;
}

const TEXT_KEYS = ["text", "label", "alt"] as const;

describe.each(EDITIONS.map((edition) => [edition.niche, edition] as const))("Tallaby Classic with the %s pack", (_niche, edition) => {
  const plain = classicConfig();
  const withPack = classicWithEdition(CLASSIC, edition).config();

  it("builds a valid site and leaves Classic's own output untouched", () => {
    expect(validateSiteConfig(withPack).success).toBe(true);
    expect(JSON.stringify(classicConfigWithEdition(plain, edition))).toBe(JSON.stringify(withPack));
    expect(JSON.stringify(plain)).toBe(JSON.stringify(classicConfig()));
  });

  it("keeps Classic's design: design system, pages, sections and node types", () => {
    expect(withPack.designSystem).toEqual(plain.designSystem);
    expect(withPack.settings).toEqual(plain.settings);
    expect(withPack.pages.map((p) => [p.slug, p.seo, p.content.sections.map((s) => s.id)])).toEqual(plain.pages.map((p) => [p.slug, p.seo, p.content.sections.map((s) => s.id)]));
    expect(nodes(withPack).map((n) => n.path)).toEqual(nodes(plain).map((n) => n.path));
  });

  it("changes only text and photos, in both languages, with no offer words and only this pack's photos", () => {
    const own = packPhotos(edition);
    const others = new Set(EDITIONS.filter((e) => e !== edition).flatMap((e) => [...packPhotos(e)]));
    const before = nodes(plain);
    let changed = 0;
    nodes(withPack).forEach(({ path, node }, i) => {
      const was = before[i]!.node;
      const { props = {} } = node;
      const wasProps = was.props ?? {};
      for (const key of new Set([...Object.keys(props), ...Object.keys(wasProps)])) {
        if (JSON.stringify(props[key]) === JSON.stringify(wasProps[key])) continue;
        expect(["src", "translations", ...TEXT_KEYS], `${path}: ${key} changed`).toContain(key);
        if (key === "src") {
          expect(own.has(String(props.src)), `${path}: ${props.src} is not a ${edition.niche} photo`).toBe(true);
          expect(others.has(String(props.src)), `${path}: ${props.src} belongs to another pack`).toBe(false);
        }
        if ((TEXT_KEYS as readonly string[]).includes(key)) {
          changed += 1;
          const ar = String(props[key] ?? "");
          const en = String((props.translations as Record<string, Record<string, unknown>> | undefined)?.en?.[key] ?? "");
          expect(ar.trim(), `${path}: empty Arabic ${key}`).not.toBe("");
          expect(en.trim(), `${path}: empty English ${key}`).not.toBe("");
          expect(/[؀-ۿ]/.test(ar), `${path}: no Arabic in "${ar}"`).toBe(true);
          expect(OFFER_COPY.test(ar) || OFFER_COPY.test(en), `${path}: offer words in "${ar}" / "${en}"`).toBe(false);
        }
      }
    });
    // Hero (eyebrow, title, line, button, three alts), footer tagline, About line; the categories title and the search box when the pack has its own.
    expect(changed).toBeGreaterThanOrEqual(8);
  });
});
