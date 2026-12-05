/**
 * Landing themes (ROADMAP F-132, owner 2026-12-05;
 * .claude/skills/store-templates/references/landing-pages.md): one-product
 * home pages, a separate kind from the store themes. A niche may have one
 * store theme (its `NICHE_TEMPLATES` row, untouched) AND one landing theme
 * (its row here). A landing theme's template category is `LANDING_CATEGORY`,
 * not an industry, so every gallery lists them under their own "Landing
 * pages" tab, last. Code only, no React here.
 *
 * Rules (landing-templates.test.ts): a row's niche is in `NICHES`, its
 * template is a `CODE_TEMPLATES` key with category `LANDING_CATEGORY`, no
 * niche or template twice, and every landing template has a row.
 */

/** The template category of every landing theme (a gallery tab, never a store industry). */
export const LANDING_CATEGORY = "landing";

export type LandingTemplate = {
  /** A `NICHES` id. */
  niche: string;
  /** A `CODE_TEMPLATES` key whose category is `LANDING_CATEGORY`. */
  template: string;
};

/** One landing theme per niche, in release order. */
export const LANDING_TEMPLATES: readonly LandingTemplate[] = [
  { niche: "vitamins-supplements", template: "khodra" }, // F-132c
];

/** Is this template category the landing themes' tab? */
export const isLandingCategory = (category: string | null | undefined): boolean => category === LANDING_CATEGORY;

/** The landing row a template serves, or undefined. */
export function landingOfTemplate(templateKey: string | null | undefined, rows: readonly LandingTemplate[] = LANDING_TEMPLATES): LandingTemplate | undefined {
  return templateKey ? rows.find((row) => row.template === templateKey) : undefined;
}
