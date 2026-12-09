/**
 * Tallaby Classic with a niche's words and photos (ROADMAP F-139, owner
 * 2026-12-08): a new store whose niche has a pack (`editions/packs/**`)
 * starts from Classic with that pack's hero, photos and trade lines, so a
 * T-shirts store's first site already talks about T-shirts. Classic's design
 * does not change: the same sections, layout, styles and design system; only
 * copy and photos that name the trade are swapped, in place.
 *
 * It works on Classic's built config (before `templateStarter` and
 * `prepareTemplateForStore`), finding each node by its section id and its
 * role (or, for the one node with neither, Classic's own text), never by
 * position in a tree. A node it expects but cannot find throws, so a Classic
 * change that breaks a slot fails the tests instead of silently keeping the
 * generic copy; the server catches it and seeds plain Classic.
 *
 * Without a pack Classic is untouched: nothing calls this, and
 * `niche-content.test.ts` checks Classic still builds its captured output.
 *
 * What is swapped (pack field → Classic element):
 * - hero slide 1: `photos.hero.wide`, `hero.alt`, `hero.eyebrow`,
 *   `hero.title`, `hero.cta`, and the store description as its line (a
 *   pack's `hero.line` is sometimes written for a search or finder hero);
 * - hero slide 2: `photos.story` with `story.alt` (its copy, "New arrivals
 *   are here", stays); slide 3: `photos.hero.tall` with `hero.alt` (its
 *   copy, "Our customers' favourites", stays);
 * - the categories title: `categories.title`;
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
import type { SiteConfig } from "../../config/schema";
import type { Localized } from "../../core/types";
import type { Edition } from "../editions/types";
import type { TemplateDefinition } from "../types";

type Node = { type: string; props?: Record<string, unknown>; children?: Node[] };
type Section = { id: string; componentTree?: Node[] };

/** Classic's own text of the header's search box (`chrome.ts`). */
const SEARCH_TEXT = "ابحث عن منتج";

function nodesOf(root: readonly Node[] | undefined, match: (node: Node) => boolean, out: Node[] = []): Node[] {
  for (const node of root ?? []) {
    if (match(node)) out.push(node);
    nodesOf(node.children, match, out);
  }
  return out;
}

function one(root: readonly Node[] | undefined, match: (node: Node) => boolean, what: string): Node {
  const found = nodesOf(root, match);
  if (found.length !== 1) throw new Error(`Classic niche content: expected one ${what}, found ${found.length}`);
  return found[0]!;
}

const byRole = (role: string) => (node: Node) => node.props?.role === role;

/** Writes a localized value into a node prop: Arabic in the prop (Classic's base language), English in `translations.en`. */
function put(node: Node, key: string, value: Localized): void {
  const props = (node.props ??= {});
  props[key] = value.ar;
  const translations = (props.translations ??= {}) as Record<string, Record<string, unknown>>;
  translations.en = { ...translations.en, [key]: value.en };
}

function sectionOf(sections: readonly Section[], id: string): Section {
  const section = sections.find((s) => s.id === id);
  if (!section) throw new Error(`Classic niche content: no section ${id}`);
  return section;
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
  if (!home || !about) throw new Error("Classic niche content: no home or about page");
  const homeSections = home.content.sections as unknown as Section[];

  // The banner carousel: slide 1 is the pack's hero, slides 2 and 3 keep their generic copy with the pack's photos.
  const hero = sectionOf(homeSections, "tallaby-classic-hero-carousel");
  const slides = nodesOf(hero.componentTree, (n) => n.type === "slide");
  if (slides.length !== 3) throw new Error(`Classic niche content: expected three hero slides, found ${slides.length}`);
  const slidePhotos: readonly { src: string; alt: Localized }[] = [
    { src: photos.hero.wide, alt: copy.hero.alt },
    { src: photos.story, alt: copy.story.alt },
    { src: photos.hero.tall, alt: copy.hero.alt },
  ];
  slides.forEach((slide, i) => {
    const image = one(slide.children, byRole("image"), `image in hero slide ${i + 1}`);
    image.props!.src = slidePhotos[i]!.src;
    put(image, "alt", slidePhotos[i]!.alt);
  });
  const first = slides[0]!.children;
  put(one(first, byRole("eyebrow"), "hero eyebrow"), "text", copy.hero.eyebrow);
  put(one(first, byRole("title"), "hero title"), "text", copy.hero.title);
  put(one(first, byRole("subtitle"), "hero line"), "text", edition.demo.store.description);
  put(one(first, byRole("cta"), "hero button"), "label", copy.hero.cta);

  const categories = sectionOf(homeSections, "tallaby-classic-categories-photo-tiles");
  put(one(categories.componentTree, byRole("title"), "categories title"), "text", copy.categories.title);

  if (copy.labels?.search && site.header) {
    const header = site.header as unknown as Section;
    put(one(header.componentTree, (n) => n.type === "text" && n.props?.text === SEARCH_TEXT, "header search text"), "text", copy.labels.search);
  }

  if (site.footer) {
    const footer = site.footer as unknown as Section;
    put(one(footer.componentTree, byRole("tagline"), "footer tagline"), "text", edition.demo.store.description);
  }

  const aboutHeader = sectionOf(about.content.sections as unknown as Section[], "tallaby-about-header");
  put(one(aboutHeader.componentTree, byRole("subtitle"), "about line"), "text", copy.about.line);

  return site;
}

/** Classic built with a pack's content (`classicConfigWithEdition`); everything else is the template's own. */
export function classicWithEdition(template: TemplateDefinition, edition: Edition): TemplateDefinition {
  return { ...template, config: () => classicConfigWithEdition(template.config(), edition) };
}
