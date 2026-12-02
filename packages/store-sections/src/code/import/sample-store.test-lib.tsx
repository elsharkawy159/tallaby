/**
 * One small store, answered to the renderer and to converted code by the same
 * queries (ROADMAP F-121): what a Drag & Drop list shows, its Liquid loop must
 * show too. Tests and `scripts/compare-code.pages.tsx` only.
 */
import { ShoppingCart, Heart } from "lucide-react";
import { selectProducts, type ProductCandidate } from "../../core/catalog-resolve";
import type { AddToCartLook, CatalogQuery, CategorySummary, ContentItemSummary, ContentQuery, ProductSummary, RenderContext } from "../../core/types";

type Locale = "ar" | "en";
type Candidate = ProductCandidate & Pick<ProductSummary, "secondImage" | "inStock" | "trending" | "seasonal" | "hasOptions">;

/** On sale or not, one photo or two, rated or not, sold out, with options, and with each badge. */
const PRODUCTS: Candidate[] = Array.from({ length: 14 }, (_, i) => {
  const n = i + 1;
  return {
    id: `item-${n}`,
    createdAt: new Date(Date.UTC(2026, 10, 28 - n)).toISOString(),
    isFeatured: n % 2 === 0,
    categoryId: `c${(n % 3) + 1}`,
    price: n === 2 ? 1249.5 : 75 * n,
    compareAtPrice: n % 3 === 1 ? 100 * n : null,
    rating: n % 4 === 0 ? null : n === 1 ? 4.75 : 4,
    sold90: n > 11 ? 0 : 40 - n,
    secondImage: n % 2 ? `https://cdn.example.com/item-${n}-b.jpg` : null,
    inStock: n !== 4 && n !== 5,
    hasOptions: n === 3 || n === 5,
    trending: n === 1 || n === 2,
    seasonal: n === 2 || n === 6,
  };
});

/** `c9` and `c10` are sub-categories; `c4` has no photo. */
const CATEGORIES = [
  ["أحذية", "Shoes"], ["حقائب", "Bags"], ["ساعات", "Watches"], ["عطور", "Perfumes"], ["نظارات", "Glasses"],
  ["إكسسوارات", "Accessories"], ["ملابس", "Clothes"], ["هدايا", "Gifts"], ["أحذية رياضية", "Trainers"], ["حقائب سفر", "Travel bags"],
] as const;

const POSTS = [
  ["كيف تختار مقاسك الصحيح", "How to pick your size"], ["خمس أفكار للهدايا", "Five gift ideas"], ["دليل العناية بالجلد", "Leather care guide"],
  ["ألوان هذا الموسم", "This season's colours"], ["رحلة المنتج من المصنع إلى بابك", "From the workshop to your door"], ["أسئلة شائعة عن الشحن", "Shipping questions"],
  ["قصة متجرنا", "Our story"],
] as const;

export const categories = (locale: Locale): CategorySummary[] =>
  CATEGORIES.map(([ar, en], i) => ({
    id: `c${i + 1}`,
    key: `c${i + 1}`,
    name: locale === "ar" ? ar : en,
    href: `/products?category=c${i + 1}`,
    image: i === 3 ? null : `https://cdn.example.com/c${i + 1}.jpg`,
    productCount: i === 5 ? 0 : 12 * (i + 1),
    parentKey: i > 7 ? `c${i - 7}` : null,
  }));

const posts = (locale: Locale): ContentItemSummary[] =>
  POSTS.map(([ar, en], i) => ({
    id: `post-${i + 1}`,
    title: locale === "ar" ? ar : en,
    href: `/blog/post-${i + 1}`,
    excerpt: i === 2 ? null : locale === "ar" ? "ملخص قصير يقرأه الزائر قبل أن يفتح المقال." : "A short summary to read before opening the post.",
    image: i === 1 ? null : `https://cdn.example.com/post-${i + 1}.jpg`,
    publishedAt: new Date(Date.UTC(2026, 9, 20 - i)).toISOString(),
  }));

const summary = (p: Candidate, locale: Locale): ProductSummary => {
  const n = p.id.slice(5);
  return {
    ...p,
    title: locale === "ar" ? `منتج المتجر رقم ${n}` : `Store product ${n}${n === "3" ? " with a longer name than the others" : ""}`,
    href: `/products/item-${n}`,
    image: `https://cdn.example.com/item-${n}.jpg`,
  };
};

/** The catalog a host loads for `queries`, by the platform's own rule (`selectProducts`). `empty`: a new store. */
export function sampleCatalog(queries: Record<string, CatalogQuery>, locale: Locale, empty = false): RenderContext["catalog"] {
  const order = CATEGORIES.map((_, i) => `c${i + 1}`);
  const products = Object.entries(queries).flatMap(([key, query]) => (query.kind === "products" ? [[key, empty ? [] : selectProducts(query, PRODUCTS, order).map((p) => summary(p, locale))] as const] : []));
  return { products: Object.fromEntries(products), categories: empty ? [] : categories(locale) };
}

export function sampleContent(queries: Record<string, ContentQuery>, locale: Locale, empty = false): NonNullable<RenderContext["content"]> {
  return { items: Object.fromEntries(Object.entries(queries).map(([key, query]) => [key, empty ? [] : posts(locale).slice(0, query.limit)])) };
}

/** As the storefront writes prices and dates (`formatPricePlain`, `formatContentDate`). */
export const formatPrice = (locale: Locale) => (amount: number) =>
  `${new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 2, numberingSystem: "latn" }).format(amount)} EGP`;
export const formatDate = (locale: Locale) => (iso: string) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-EG", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

// ---------------------------------------------------------------------------
// The storefront's card buttons, still: the markup and classes of `StoreCardAddToCart` (a product that
// isn't in the cart) and `StoreWishlistButton` (a guest) in apps/ecommerce, which need its providers.
// ---------------------------------------------------------------------------

const BUTTON = "inline-flex items-center justify-center rtl:flex-row-reverse cursor-pointer whitespace-nowrap text-sm disabled:pointer-events-none disabled:opacity-50 shrink-0 gap-1.5";
const SOLID = "border-0 bg-(--sf-brand) text-(--sf-brand-ink) shadow-none hover:bg-[color-mix(in_srgb,var(--sf-brand)_86%,#000)] hover:text-(--sf-brand-ink)";
const LOOKS: Record<AddToCartLook, string> = {
  button: `h-8 rounded-full px-3 font-semibold ${SOLID}`,
  outline: "h-8 rounded-full px-3 font-semibold border-[1.5px] border-(--sf-brand) bg-transparent text-(--sf-brand) shadow-none",
  icon: `font-semibold size-8 rounded-full p-0 md:size-9 ${SOLID}`,
  text: "h-auto rounded-none border-0 bg-transparent p-0 font-medium text-(--sf-brand) underline underline-offset-4 shadow-none",
};

export const cardButtons = (locale: Locale): Pick<RenderContext, "renderAddToCart" | "renderWishlistButton"> => ({
  renderAddToCart: (product, { look = "button" } = {}) => {
    const add = locale === "ar" ? "أضف إلى السلة" : "Add to Cart";
    const soldOut = locale === "ar" ? "غير متوفر" : "Out of Stock";
    const off = !product.inStock && !product.hasOptions;
    const icon = <ShoppingCart className="size-3.5 shrink-0 md:size-4" aria-hidden />;
    return (
      <button type="button" disabled={off} aria-label={look === "icon" ? (off ? soldOut : add) : undefined} className={`${BUTTON} ${LOOKS[look]}`}>
        {look === "icon" ? icon : off ? soldOut : <>{look !== "text" && icon}<span>{add}</span></>}
      </button>
    );
  },
  renderWishlistButton: () => (
    <button type="button" aria-label="wishlist" className="inline-flex items-center justify-center size-9 rounded-full border border-(--sf-line) bg-(--sf-paper) text-(--sf-ink) shadow-none hover:bg-(--sf-shelf)">
      <Heart className="size-4" aria-hidden />
    </button>
  ),
});
