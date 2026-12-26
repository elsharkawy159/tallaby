/**
 * A store category's own texts (ROADMAP.md F-165; `page_text`, 0221): the
 * description on its page, and its title and description in search results and
 * shared links. Each is per language and shows only on pages in that language:
 * an Arabic paragraph never lands on the English page, which keeps its default.
 */
import { z } from "zod";

/** The languages a seller writes them in (the dashboard's two name fields). */
export const CATEGORY_TEXT_LANGUAGES = ["ar", "en"] as const;
export type CategoryTextLanguage = (typeof CATEGORY_TEXT_LANGUAGES)[number];

/** Longest text of each field; the search ones match Website › SEO. */
export const CATEGORY_TEXT_MAX = { description: 600, seoTitle: 120, seoDescription: 320 } as const;
export type CategoryTextField = keyof typeof CATEGORY_TEXT_MAX;

export type CategoryTexts = Partial<Record<CategoryTextField, string>>;
export type CategoryPageText = Partial<Record<CategoryTextLanguage, CategoryTexts>>;

const text = (field: CategoryTextField) => z.string().trim().max(CATEGORY_TEXT_MAX[field]).optional();
const texts = z.object({ description: text("description"), seoTitle: text("seoTitle"), seoDescription: text("seoDescription") }).strict();

/** What the dashboard sends: the whole value, which replaces the saved one. */
export const categoryPageTextSchema = z.object({ ar: texts.optional(), en: texts.optional() }).strict().transform(cleanCategoryPageText);

/** Only the texts that say something; a language with none is left out. Search texts are one line. */
export function cleanCategoryPageText(value: unknown): CategoryPageText {
  const out: CategoryPageText = {};
  for (const language of CATEGORY_TEXT_LANGUAGES) {
    const own = (value as Record<string, unknown> | null | undefined)?.[language] as Record<string, unknown> | null | undefined;
    const kept: CategoryTexts = {};
    for (const field of Object.keys(CATEGORY_TEXT_MAX) as CategoryTextField[]) {
      const raw = own?.[field];
      if (typeof raw !== "string") continue;
      const clean = field === "description" ? raw.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : raw.replace(/\s+/g, " ").trim();
      if (clean) kept[field] = clean;
    }
    if (Object.keys(kept).length) out[language] = kept;
  }
  return out;
}

/** The category's texts for a page in `language`; empty when it has none in that language. */
export function categoryTexts(pageText: CategoryPageText | null | undefined, language: string): CategoryTexts {
  return language === "ar" || language === "en" ? (pageText?.[language] ?? {}) : {};
}
