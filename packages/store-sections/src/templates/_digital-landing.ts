/**
 * What the digital-products landing themes share (ROADMAP F-163; rules in
 * `.claude/skills/store-templates/references/landing-pages.md`): the category,
 * the content pages, the buy panel's anchor and the binds of the sections
 * every one of them has. Each theme chooses its own sections, layouts, order,
 * tokens and copy. No React here.
 */
import type { SectionInstance } from "../config/schema";
import type { Localized } from "../core/types";
import { L } from "../designs/_kit";
import { DELIVERY_QUESTIONS, ownCopy } from "./_digital";
import { digitalStoreParts } from "./_digital-store";
import { LANDING_CATEGORY } from "./editions/landing-templates";
import { editionPhoto } from "./editions/media";
import type { LookDefaults } from "./editions/types";
import { aboutBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds } from "./kit/bind";
import { footerSection } from "./kit/sections/footer";
import { headerSection } from "./kit/sections/header";
import { defineTheme, type ThemeSpec } from "./kit/theme";
import type { TemplateDefinition } from "./types";

type Copy = {
  announcement: Localized;
  hero: { title: Localized; line: Localized };
  newsletter: { title: Localized; line: Localized };
  footer: Localized;
  about: { title: Localized; line: Localized; text: Localized };
  contact: Localized;
  /** The FAQ page's first question, before the delivery ones; the home has its own questions in `own`. */
  question: { question: Localized; answer: Localized };
  /** Copy of the theme's own sections, by setting (`"buy.include.0.text"`). */
  own: Readonly<Record<string, Localized>>;
  /** Pictures, by setting, as slugs in the theme's folder; the alt text goes in `own`. */
  photos: Readonly<Record<string, string>>;
  aboutAlt: Localized;
};

type Spec = Omit<ThemeSpec, "category" | "header" | "footer" | "pages" | "content" | "bind" | "motion" | "version" | "changelog" | "home"> & {
  header: "bar" | "centered" | "minimal";
  footer: "columns" | "line" | "brand";
  copy: Copy;
  home: (section: ReturnType<typeof digitalStoreParts>["section"]) => readonly SectionInstance[];
};

export const landingFolder = (key: string) => `landing/${key}`;

/** The buy panel, reached by every `#buy` link on the page. */
export const atBuy = (section: SectionInstance): SectionInstance => ({ ...section, style: { ...section.style, shell: { anchor: "buy" } } });

export function digitalLanding({ header, footer, copy, home, ...spec }: Spec): TemplateDefinition {
  const { section, pages } = digitalStoreParts(spec.key, spec.radius);
  const photo = (slug: string) => editionPhoto(landingFolder(spec.key), slug);
  const own = ownCopy(copy.own, Object.fromEntries(Object.entries(copy.photos).map(([target, slug]) => [target, photo(slug)])));
  const content: LookDefaults = {
    announcement: [copy.announcement],
    hero: copy.hero,
    newsletter: copy.newsletter,
    footer: { line: copy.footer },
    about: { ...copy.about, alt: copy.aboutAlt },
    contact: { title: L("تواصل معنا", "Contact us"), line: copy.contact },
    faq: { line: L("المحتوى والدفع والتحميل.", "Contents, payment and downloads."), items: [copy.question, ...DELIVERY_QUESTIONS] },
    custom: own.custom,
    photos: { about: photo("scene-about"), story: photo("scene-about"), custom: own.photos },
  };
  return defineTheme({
    ...spec,
    version: 1,
    changelog: `${spec.name.en} v1.`,
    category: LANDING_CATEGORY,
    motion: { reveal: true, hoverZoom: false },
    header: section("header", headerSection(header), { show_account: false, show_language: false }),
    footer: section("footer", footerSection(footer), { show_account: true }),
    home: home(section),
    pages,
    content,
    bind: {
      ...headerBinds(),
      "hero.heading": "hero.title",
      "hero.line": "hero.line",
      ...newsletterBinds(),
      ...footerBinds(),
      ...aboutBinds(),
      ...contactBinds(),
      ...faqBinds(),
      ...own.bind,
    },
  });
}

/** `{ "faq-home.question.0.question": …, … }` from pairs, for a home FAQ. */
export const questions = (id: string, rows: readonly [question: Localized, answer: Localized][]): Record<string, Localized> =>
  Object.fromEntries(rows.flatMap(([question, answer], i) => [[`${id}.question.${i}.question`, question], [`${id}.question.${i}.answer`, answer]]));

/** Numbered blocks from rows: `rows("benefits.item", ["title", "text"], [[…], […]])`. */
export const rows = (target: string, settings: readonly string[], values: readonly (readonly Localized[])[]): Record<string, Localized> =>
  Object.fromEntries(values.flatMap((row, i) => row.map((value, k) => [`${target}.${i}.${settings[k]}`, value])));
