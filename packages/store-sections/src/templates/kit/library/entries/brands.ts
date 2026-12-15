/**
 * The brands category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/brands.md`): eight tree designs of
 * `designs/brands/` as presets of the `brands` and `brand-feature` kit
 * sections. Entry ids are the design ids.
 *
 * The Liquid objects carry no brands, so every brand is a block the seller
 * renames or gives a logo. The placeholders are neutral («علامة ١» / "Brand 1"),
 * never names that could pass for a real brand. The two press designs are
 * dropped (a made-up quote from a made-up publication), and the brand cards'
 * product counts (made-up numbers) became a "Shop products" line.
 */
import { brandFeature } from "../../sections/brand-feature";
import { brands } from "../../sections/brands";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const arNum = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]!);

/** A placeholder brand: «علامة n» / "Brand n". */
const brand = (n: number, extra: { line?: boolean; link?: boolean } = {}): KitBlock => ({
  type: "brand",
  settings: {
    name: bi(`علامة ${arNum(n)}`, `Brand ${n}`),
    line: extra.line ? bi("تسوّق المنتجات", "Shop products") : bi("", ""),
    ...(extra.link && { link: "/products" }),
  },
});
const brandList = (count: number, extra: { line?: boolean; link?: boolean } = {}): KitBlock[] => Array.from({ length: count }, (_, i) => brand(i + 1, extra));

const letter = (ar: string, en: string): KitBlock => ({ type: "letter", settings: { letter: bi(ar, en) } });

/** The section's defaults spelled out, so each entry reads as the whole look. */
const BASE: KitSettings = { layout: "row", columns: 6, logos: "muted", tone: "page", align: "center" };

const BRAND_WORDS = ["brands", "logos", "علامات تجارية", "ماركات", "شعارات"];
const words = (...more: string[]): readonly string[] => [...BRAND_WORDS, ...more];

const CARRY = { heading: bi("علامات تجارية نبيعها", "Brands we carry") };
const SHOP_BY = { heading: bi("تسوّق حسب العلامة التجارية", "Shop by brand"), button: bi("كل المنتجات", "All products"), link: "/products" };

const entry = (id: string, name: [string, string], settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "brands", kit: "brands", name: bi(...name), make: () => brands(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const BRANDS_ENTRIES: readonly LibraryEntry[] = [
  entry("brands-row", ["شريط العلامات التجارية", "Logo row"],
    { ...CARRY },
    brandList(6), words("row", "strip", "trust", "شريط")),
  entry("brands-wall", ["حائط العلامات التجارية", "Logo wall"],
    { layout: "wall", columns: 4, ...CARRY },
    brandList(8), words("wall", "marquee", "حائط")),
  entry("brands-tiles", ["تسوّق حسب العلامة التجارية", "Shop by brand"],
    { layout: "tiles", columns: 4, logos: "color", align: "start", ...SHOP_BY },
    brandList(8, { line: true, link: true }), words("shop by brand", "tiles", "تسوق حسب الماركة", "بطاقات")),
  entry("brands-cards", ["بطاقات العلامات التجارية", "Brand cards"],
    { layout: "cards", columns: 4, logos: "color", align: "start", eyebrow: bi("العلامات التجارية", "Brands"), ...SHOP_BY },
    brandList(4, { line: true, link: true }), words("cards", "shop by brand", "كروت", "بطاقات")),
  entry("brands-ruled", ["شبكة بخطوط رفيعة", "Ruled grid"],
    { layout: "ruled", columns: 4, align: "start", ...CARRY },
    brandList(8, { link: true }), words("grid", "ruled", "شبكة", "خطوط")),
  entry("brands-az", ["فهرس بالحروف", "A–Z index"],
    { layout: "az", align: "start", heading: bi("كل العلامات التجارية", "All brands") },
    [
      letter("أ", "A"), brand(1, { link: true }), brand(2, { link: true }), brand(3, { link: true }),
      letter("ب", "B"), brand(4, { link: true }), brand(5, { link: true }),
      letter("ك", "K"), brand(6, { link: true }), brand(7, { link: true }),
      letter("ن", "N"), brand(8, { link: true }), brand(9, { link: true }), brand(10, { link: true }),
    ],
    words("a-z", "index", "directory", "فهرس", "حروف")),
  entry("brands-bubbles", ["علامات تجارية في دوائر", "Logo bubbles"],
    { layout: "bubbles", heading: bi("علامات تجارية نحبها", "Brands we love") },
    brandList(7, { link: true }), words("bubbles", "round", "playful", "دوائر")),
  {
    id: "brands-featured", category: "brands", kit: "brand-feature",
    name: bi("علامة تجارية مميزة", "Featured brand"),
    make: () => brandFeature(),
    settings: {
      tone: "shelf", media_side: "end",
      name: bi("اسم العلامة التجارية", "Brand name"),
      line: bi("تشكيلة من منتجات هذه العلامة التجارية بمواصفات واضحة.", "A range of this brand's products with clear specs."),
      button: bi("كل المنتجات", "All products"), link: "/products",
    },
    keywords: words("featured", "official dealer", "one brand", "مميزة", "وكيل", "ماركة واحدة"),
  },
];
