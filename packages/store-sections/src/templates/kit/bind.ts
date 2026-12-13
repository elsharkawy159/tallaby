/**
 * The `bind` map of a Liquid theme (`theme.ts`): which niche content kit slot
 * (`editions/kit.ts`) fills which section setting. A theme's own copy and
 * photos, and every niche pack's, reach its sections only through it, so a
 * pack works on any theme that binds the slots it fills.
 *
 * A key names a setting of one of the theme's Liquid sections by the id it was
 * placed with (`kitSections(key)(id, …)`): `"<section>.<setting>"`, or
 * `"<section>.<block type>.<n>.<setting>"` for the n-th block (from 0) of a
 * type. A value is a slot path (`"hero.title"`, `"trust.0.line"`,
 * `"photos.tiles.0"`); `optional(slot)` marks a slot the section shows only
 * when the content has it (a cleared setting, a dropped block otherwise), and
 * `firstOf(a, b)` takes the first of several slots the content has (the about
 * photo, else the story photo); the last one is the slot it requires.
 *
 * The helpers below are the kit's default binds, one per kit section; a theme
 * spreads the ones it uses and overrides single keys. Data only: what a bind
 * may target is checked against the sections' schemas by `defineTheme`.
 * No React here.
 */
import { KIT_COUNTS } from "../editions/kit";

/** `"<section>.<setting>"` or `"<section>.<block type>.<n>.<setting>"` → a slot path, `optional()` for one the content may lack. */
export type Bind = Readonly<Record<string, string>>;

const OPTIONAL = "?";
const OR = "|";

/** A slot the section shows only when the content has it. */
export const optional = (slot: string): string => `${slot}${OPTIONAL}`;

/** The first of these slots the content has; the last is the one the theme requires (wrap it in `optional` to require none). */
export const firstOf = (...slots: readonly string[]): string => slots.join(OR);

/** One bind, parsed. */
export type BindEntry = {
  /** The key as written. */
  target: string;
  section: string;
  setting: string;
  /** For a block setting: the block type and its place among the blocks of that type (from 0). */
  block?: { type: string; index: number };
  /** The slot it requires: the last of `slots`. */
  slot: string;
  /** The slots it reads, the first the content has wins (one, unless written with `firstOf`). */
  slots: readonly string[];
  optional: boolean;
};

/** Every bind of a map, parsed; throws on a key that names no setting. */
export function parseBind(bind: Bind): BindEntry[] {
  return Object.entries(bind).map(([target, value]) => {
    const parts = target.split(".");
    const isOptional = value.endsWith(OPTIONAL);
    const slots = (isOptional ? value.slice(0, -OPTIONAL.length) : value).split(OR);
    if (slots.some((slot) => !slot)) throw new Error(`bind "${target}": an empty slot in "${value}"`);
    const read = { slot: slots.at(-1)!, slots, optional: isOptional };
    if (parts.length === 2 && parts.every(Boolean)) return { target, section: parts[0]!, setting: parts[1]!, ...read };
    if (parts.length === 4 && /^\d+$/.test(parts[2]!) && parts.every(Boolean)) {
      return { target, section: parts[0]!, setting: parts[3]!, block: { type: parts[1]!, index: Number(parts[2]) }, ...read };
    }
    throw new Error(`bind "${target}": write "<section>.<setting>" or "<section>.<block type>.<n>.<setting>"`);
  });
}

/** What a slot holds, so a bind is checked against its setting's type. */
export type SlotKind = "photo" | "link" | "copy";

export const slotKind = (slot: string): SlotKind => (slot.startsWith("photos.") ? "photo" : slot.endsWith(".href") ? "link" : "copy");

// ── The kit's default binds ─────────────────────────────────────────────────

const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const of = (id: string, pairs: Record<string, string>): Bind => Object.fromEntries(Object.entries(pairs).map(([setting, slot]) => [`${id}.${setting}`, slot]));

/** Header (`headerSection`): the first announcement line. */
export const headerBinds = (id = "header"): Bind => of(id, { announcement: "announcement.0" });

/**
 * Header links (`headerSection`'s `link` blocks) from the pack's `nav`, when
 * it writes some: without them the header shows the store's own pages. Use
 * it only when the design needs trade links, since a store keeps its header.
 */
export const navBinds = (id = "header", count: number = KIT_COUNTS.nav): Bind =>
  Object.fromEntries(range(count).flatMap((i) => [[`${id}.link.${i}.label`, optional(`nav.${i}.label`)], [`${id}.link.${i}.url`, optional(`nav.${i}.href`)]]));

/** Any kit hero (`heroSplit`, `heroFull`, `heroEditorial`). `tall: false` for a hero placed without a phone crop. */
export const heroBinds = (id = "hero", o: { tall?: boolean } = {}): Bind =>
  of(id, {
    heading: "hero.title",
    line: "hero.line",
    button: "hero.cta",
    image: "photos.hero.wide",
    ...(o.tall !== false && { image_tall: "photos.hero.tall" }),
    image_alt: "hero.alt",
  });

/** A category grid or rail (`collectionGrid`, `collectionRail`): its heading and line. */
export const collectionBinds = (id = "collections"): Bind => of(id, { heading: "categories.title", line: "categories.line" });

/** The main products grid or rail (`productsGrid`, `productsRail`): its heading and line. */
export const productsBinds = (id = "products"): Bind => of(id, { heading: "products.primary.title", line: "products.primary.line" });

/** The story (`story`). */
export const storyBinds = (id = "story"): Bind =>
  of(id, { eyebrow: "story.eyebrow", heading: "story.title", text: "story.text", button: "story.cta", image: "photos.story", image_alt: "story.alt" });

/** A `story` section used as a banner: the kit's banner copy and photo. */
export const bannerBinds = (id = "banner"): Bind =>
  of(id, { eyebrow: "banner.eyebrow", heading: "banner.title", text: "banner.line", button: "banner.cta", image: "photos.banner", image_alt: "banner.alt" });

/** Promises (`promises`): the heading and the four promises. */
export const promisesBinds = (id = "promises"): Bind =>
  of(id, { heading: "promises.title", ...Object.fromEntries(range(KIT_COUNTS.trust).flatMap((i) => [[`title_${i + 1}`, `trust.${i}.title`], [`line_${i + 1}`, `trust.${i}.line`]])) });

/**
 * Steps (`steps`): the kit's routine slots, `features` (a title, then four
 * steps of a title and a line); the eyebrow and line show only when the
 * content has them. The photo is the theme's to bind.
 */
export const stepsBinds = (id = "steps"): Bind =>
  of(id, {
    eyebrow: optional("features.eyebrow"),
    heading: "features.title",
    line: optional("features.line"),
    ...Object.fromEntries(range(KIT_COUNTS.features).flatMap((i) => [[`title_${i + 1}`, `features.items.${i}.title`], [`line_${i + 1}`, `features.items.${i}.line`]])),
  });

/** Newsletter (`newsletter`): its heading and line. Its `form` is the theme's (`"newsletter"`). */
export const newsletterBinds = (id = "newsletter"): Bind => of(id, { heading: "newsletter.title", line: "newsletter.line" });

/** Footer (`footerSection`): the line about the store; without it the footer shows the store's own description. */
export const footerBinds = (id = "footer"): Bind => of(id, { about: optional("footer.line") });

/** About page (`aboutPage`). Its photo is the content's about photo, else its story photo (the editions README's fallback). */
export const aboutBinds = (id = "about"): Bind =>
  of(id, { heading: "about.title", line: "about.line", text: "about.text", image: firstOf("photos.about", "photos.story"), image_alt: "about.alt" });

/**
 * Contact page (`contactPage`): its heading and line. Never the address or
 * the hours: a store keeps this page, and those are the seller's own facts.
 */
export const contactBinds = (id = "contact"): Bind => of(id, { heading: "contact.title", line: "contact.line" });

/** FAQ page (`faqPage`): its line and up to five `question` blocks from `faq.items`. */
export const faqBinds = (id = "faq", count: number = KIT_COUNTS.faqItems): Bind => ({
  ...of(id, { line: "faq.line" }),
  ...Object.fromEntries(range(count).flatMap((i) => [[`${id}.question.${i}.question`, optional(`faq.items.${i}.question`)], [`${id}.question.${i}.answer`, optional(`faq.items.${i}.answer`)]])),
});
