import { categoryTexts } from "@workspace/lib/store-sites/category-page-text";
import type { StorefrontCategory } from "@/lib/storefront.server";

/** The seller's own words under a category's title (F-165); nothing when it has none in this language. */
export function CategoryDescription({ category, locale }: { category: StorefrontCategory; locale: string }) {
  const { description } = categoryTexts(category.pageText, locale);
  if (!description) return null;
  return <p className="-mt-2 mb-6 max-w-[70ch] text-pretty whitespace-pre-line break-words leading-relaxed text-(--sf-muted)">{description}</p>;
}
