/**
 * Tallaby Classic with a niche's words and photos (ROADMAP F-139, owner
 * 2026-12-08): a new store whose niche has a pack (`editions/packs/**`)
 * starts from Classic with that pack's hero, photos and trade lines, so a
 * T-shirts store's first site already talks about T-shirts. Classic's design
 * does not change: the same sections, layout, styles and design system; only
 * copy and photos that name the trade are swapped, in place.
 *
 * It works on Classic's built config (before `templateStarter` and
 * `prepareTemplateForStore`). Since v11 the home and page sections are Liquid
 * (`./liquid.ts`): it writes the pack's values into their settings, finding
 * each section by its id and each slide by its block id; the header and the
 * footer are still element trees, found by role (or, for the one node with
 * neither, Classic's own text). A section, setting or node it expects but
 * cannot find throws, so a Classic change that breaks a slot fails the tests
 * instead of silently keeping the generic copy; the server catches it and
 * seeds plain Classic.
 *
 * Without a pack Classic is untouched: nothing calls this, and
 * `niche-content.test.ts` checks Classic still builds its captured output.
 *
 * What is swapped (pack field → Classic setting or element):
 * - hero slide 1: `photos.hero.wide`, `hero.alt`, `hero.eyebrow`,
 *   `hero.title`, `hero.cta`, and the store description as its line (a
 *   pack's `hero.line` is sometimes written for a search or finder hero);
 * - hero slide 2: `photos.story` with `story.alt` (its copy, "New arrivals
 *   are here", stays); slide 3: `photos.hero.tall` with `hero.alt` (its
 *   copy, "Our customers' favourites", stays);
 * - the categories heading: `categories.title`;
 * - the header's search placeholder: `labels.search`, when the pack has one;
 * - the footer tagline: the demo store's description (a pack's
 *   `footer.line` often names its demo store);
 * - the About page's header line: `about.line`.
 * Everything else keeps Classic's generic shop wording (the welcome strip,
 * which is the store's own name; product section titles; the newsletter;
 * Contact and FAQ, whose questions are about orders, delivery and payment).
 *
 * Pure: no database, no React. Only the pack's type is imported, so the
 * catalog never imports the packs through Classic.
 */
import type { CodeNodeProps } from "../../code/code-node";
import { normalizeSettingValue, type SettingDef } from "../../code/section-schema";
import type { SectionInstance, SiteConfig } from "../../config/schema";
import type { Localized } from "../../core/types";
import type { Edition } from "../editions/types";
import type { TemplateDefinition } from "../types";
import { CLASSIC_LIQUID_IDS, classicLiquidId } from "./liquid";

type Node = { type: string; props?: Record<string, unknown>; children?: Node[] };
type TreeSection = { id: string; componentTree?: Node[] };

/** Classic's own text of the header's search box (`chrome.ts`). */
const SEARCH_TEXT = "ابحث عن منتج";

const fail = (what: string): never => {
  throw new Error(`Classic niche content: ${what}`);
};

function nodesOf(root: readonly Node[] | undefined, match: (node: Node) => boolean, out: Node[] = []): Node[] {
  for (const node of root ?? []) {
    if (match(node)) out.push(node);
    nodesOf(node.children, match, out);
  }
  return out;
}

function one(root: readonly Node[] | undefined, match: (node: Node) => boolean, what: string): Node {
  const found = nodesOf(root, match);
  if (found.length !== 1) fail(`expected one ${what}, found ${found.length}`);
  return found[0]!;
}

const byRole = (role: string) => (node: Node) => node.props?.role === role;

/** Writes a localized value into a tree node prop: Arabic in the prop (Classic's base language), English in `translations.en`. */
function put(node: Node, key: string, value: Localized): void {
  const props = (node.props ??= {});
  props[key] = value.ar;
  const translations = (props.translations ??= {}) as Record<string, Record<string, unknown>>;
  translations.en = { ...translations.en, [key]: value.en };
}

/** The code element's props of a Liquid section of a page, by its local id (`./liquid.ts`). */
function codeOf(sections: readonly SectionInstance[], local: string): CodeNodeProps {
  const id = classicLiquidId(local);
  const section = sections.find((s) => s.id === id) ?? fail(`no section ${id}`);
  const node = section.componentTree?.[0]?.children[0];
  if (node?.type !== "code") fail(`section ${id} is not a Liquid section`);
  return node!.props as CodeNodeProps;
}

/** Writes `value` into a setting of a section (or of one of its blocks), cleaned as the schema says; refuses a value the setting does not take. */
function write(props: CodeNodeProps, setting: string, value: unknown, block?: string): void {
  const target = block ? (props.blocks.find((b) => b.id === block) ?? fail(`no block ${block}`)) : undefined;
  const defs: readonly SettingDef[] = target ? (props.schema.blocks.find((b) => b.type === target.type)?.settings ?? []) : props.schema.settings;
  const def = defs.find((d) => "id" in d && d.id === setting) ?? fail(`no setting ${block ? `${block}.` : ""}${setting}`);
  const clean = normalizeSettingValue(def, value);
  if (clean === undefined) fail(`${JSON.stringify(value)?.slice(0, 60)} does not fit ${setting}`);
  (target ? target.settings : props.settings)[setting] = clean;
}

/**
 * Classic's config (as `classicConfig()` builds it) with the pack's content in
 * its trade slots. Returns a new config; the given one is not changed.
 */
export function classicConfigWithEdition(config: SiteConfig, edition: Edition): SiteConfig {
  const site = structuredClone(config);
  const { copy, photos } = edition;
  const home = site.pages.find((p) => p.isHome);
  const about = site.pages.find((p) => p.slug === "about");
  if (!home || !about) fail("no home or about page");
  const homeSections = home!.content.sections;

  // The banner carousel: slide 1 is the pack's hero, slides 2 and 3 keep their generic copy with the pack's photos.
  const hero = codeOf(homeSections, CLASSIC_LIQUID_IDS.hero);
  const slides = hero.blocks.filter((b) => b.type === "slide");
  if (slides.length !== 3) fail(`expected three hero slides, found ${slides.length}`);
  const slidePhotos: readonly { src: string; alt: Localized }[] = [
    { src: photos.hero.wide, alt: copy.hero.alt },
    { src: photos.story, alt: copy.story.alt },
    { src: photos.hero.tall, alt: copy.hero.alt },
  ];
  slides.forEach((slide, i) => {
    write(hero, "image", slidePhotos[i]!.src, slide.id);
    write(hero, "image_alt", slidePhotos[i]!.alt, slide.id);
  });
  const first = slides[0]!.id;
  write(hero, "eyebrow", copy.hero.eyebrow, first);
  write(hero, "heading", copy.hero.title, first);
  write(hero, "line", edition.demo.store.description, first);
  write(hero, "button", copy.hero.cta, first);

  write(codeOf(homeSections, CLASSIC_LIQUID_IDS.categories), "heading", copy.categories.title);

  if (copy.labels?.search && site.header) {
    const header = site.header as unknown as TreeSection;
    put(one(header.componentTree, (n) => n.type === "text" && n.props?.text === SEARCH_TEXT, "header search text"), "text", copy.labels.search);
  }

  if (site.footer) {
    const footer = site.footer as unknown as TreeSection;
    put(one(footer.componentTree, byRole("tagline"), "footer tagline"), "text", edition.demo.store.description);
  }

  write(codeOf(about!.content.sections, CLASSIC_LIQUID_IDS.aboutHeader), "line", copy.about.line);

  return site;
}

/** Classic built with a pack's content (`classicConfigWithEdition`); everything else is the template's own. */
export function classicWithEdition(template: TemplateDefinition, edition: Edition): TemplateDefinition {
  return { ...template, config: () => classicConfigWithEdition(template.config(), edition) };
}
