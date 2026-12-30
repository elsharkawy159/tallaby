import { isTemplatePage } from "@workspace/store-sections";
import type { SectionInstance, SiteLocale } from "@workspace/store-sections";
import {
  MAX_MENU_ITEMS,
  MOBILE_MENU_PROP,
  CHROME_DESIGN_PROP,
  chromeText,
  mobileMenuRows,
  type ChromeMenuItem,
  type ChromeText,
} from "@workspace/store-sections/render";
import type { EditorBrand, EditorCategory } from "@workspace/store-editor/editor.dto";
import type { WebsitePageRow } from "../../website.types";

/**
 * Pure helpers of the Header & footer page (ROADMAP.md F-134). The settings
 * themselves are read, cleaned and drawn by `@workspace/store-sections`.
 */

export const newId = () => `i${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;

/** A place a link can lead to, with its name in both languages (data: both are saved whatever the dashboard language). */
export type LinkTarget = { href: string; name: ChromeText };
export type LinkTargets = { places: LinkTarget[]; pages: LinkTarget[]; categories: LinkTarget[]; brands: LinkTarget[] };

const PLACES: LinkTarget[] = [
  { href: "/", name: { ar: "الرئيسية", en: "Home" } },
  { href: "/products", name: { ar: "كل المنتجات", en: "All products" } },
  { href: "/brands", name: { ar: "العلامات التجارية", en: "Brands" } },
  { href: "/blog", name: { ar: "المدونة", en: "Blog" } },
  { href: "/contact", name: { ar: "تواصل معنا", en: "Contact us" } },
  { href: "/about", name: { ar: "عن المتجر", en: "About us" } },
  { href: "/faq", name: { ar: "الأسئلة الشائعة", en: "FAQ" } },
  { href: "/shipping", name: { ar: "الشحن والتوصيل", en: "Delivery" } },
  { href: "/returns", name: { ar: "الاسترجاع والاستبدال", en: "Returns" } },
  { href: "/privacy", name: { ar: "سياسة الخصوصية", en: "Privacy policy" } },
  { href: "/terms", name: { ar: "الشروط والأحكام", en: "Terms" } },
  { href: "/profile", name: { ar: "حسابي", en: "My account" } },
  { href: "/profile/orders", name: { ar: "طلباتي", en: "My orders" } },
  { href: "/profile/wishlist", name: { ar: "المفضلة", en: "Wishlist" } },
  { href: "/cart", name: { ar: "السلة", en: "Cart" } },
];

/** The category's name with the ones it sits in: "Women › Dresses". */
export function categoryPath(category: EditorCategory, all: readonly EditorCategory[], locale: string): string {
  const names: string[] = [];
  const seen = new Set<string>();
  for (let at: EditorCategory | undefined = category; at && !seen.has(at.id); at = all.find((c) => c.id === at!.parentId)) {
    seen.add(at.id);
    names.unshift(chromeText(at.name, locale));
  }
  return names.join(" › ");
}

/** Everything in the store a link can lead to. A page the seller made wins over the store's own page at that address. */
export function linkTargets(pages: readonly WebsitePageRow[], categories: readonly EditorCategory[], brands: readonly EditorBrand[]): LinkTargets {
  const own = pages.filter((page) => !page.isHome && !isTemplatePage(page)).map((page) => ({ href: `/${page.slug}`, name: page.name.ar || page.name.en ? page.name : { en: page.slug } }));
  const taken = new Set(own.map((page) => page.href));
  return {
    places: PLACES.filter((place) => !taken.has(place.href)),
    pages: own,
    categories: categories.map((c) => ({ href: `/products?category=${encodeURIComponent(c.id)}`, name: c.name })),
    brands: brands.map((b) => ({ href: `/products?brand=${encodeURIComponent(b.id)}`, name: b.name })),
  };
}

export const allTargets = (targets: LinkTargets): LinkTarget[] => [...targets.places, ...targets.pages, ...targets.categories, ...targets.brands];

/** A label after the link's place changed: the new place's name, unless the seller typed their own. */
export function labelFor(label: ChromeText, before: LinkTarget | undefined, after: LinkTarget | undefined): ChromeText {
  if (!after) return label;
  const typed = (["ar", "en"] as const).some((locale) => label[locale]?.trim() && label[locale] !== before?.name[locale]);
  return typed ? label : { ...after.name };
}

/** The theme's own menu as the seller's items, so editing starts from what the store shows now. */
export function menuFromTheme(header: SectionInstance): ChromeMenuItem[] {
  const { [MOBILE_MENU_PROP]: _menu, [CHROME_DESIGN_PROP]: _design, ...props } = header.props;
  const theme = { ...header, props };
  const english = new Map(mobileMenuRows(theme, "en").map((row) => [row.id, row.label]));
  return mobileMenuRows(theme, "ar")
    .filter((row) => row.href && (row.label || english.get(row.id)))
    .slice(0, MAX_MENU_ITEMS)
    .map((row) => ({ id: newId(), type: "link", href: row.href, label: { ar: row.label, en: english.get(row.id) } }));
}

/** The languages the seller writes in: the store's, its first one first. */
export const textLocales = (locales: readonly SiteLocale[], first: SiteLocale): SiteLocale[] => [first, ...locales.filter((locale) => locale !== first)];

/** A list with one entry changed or (null) removed. */
export const withEntry = <T extends { id: string }>(list: readonly T[], id: string, next: T | null): T[] => list.flatMap((entry) => (entry.id === id ? (next ? [next] : []) : [entry]));
