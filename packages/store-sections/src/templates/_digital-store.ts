/**
 * What the digital-products store themes place the same way (ROADMAP F-161):
 * the store's 4th category as a row, the second four newest in the library
 * grid, the content pages and the demo store's rows. Each theme keeps its own
 * hero, signature section, order, tokens and copy. No React here.
 */
import { L } from "../designs/_kit";
import type { LiquidPage } from "./_liquid";
import { editionPhoto } from "./editions/media";
import { aboutPage } from "./kit/sections/about-page";
import { contactPage } from "./kit/sections/contact-page";
import { faqPage } from "./kit/sections/faq-page";
import { kitSections } from "./kit/compose";
import { themeLib } from "./kit/theme";
import { demoStore, type DemoProductRow } from "./library-template";
import type { Localized } from "../core/types";

/** Generic shop words written over the library grid: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export function digitalStoreParts(key: string, radius: number) {
  const section = kitSections(key);
  const lib = themeLib(key, radius);
  const pages: readonly LiquidPage[] = [
    { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
    { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
    { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
  ];
  return {
    section,
    pages,
    /** The store's 4th category, three across: none of it is in either grid of the demo store. */
    categoryRow: () => lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
    /** The next four newest: never one of the main grid's. */
    moreNew: () =>
      lib("products-grid", {
        lists: [{ source: "newest", offset: 4, limit: 4 }],
        links: { "/products": "/products?sort=newest" },
        text: { "وصل حديثًا": L("المزيد من الجديد", "More new arrivals"), "أحدث المنتجات في المتجر.": L("أُضيفت إلى المتجر مؤخرًا.", "Recently added to the shop.") },
        nodes: { "المنتجات": { tablet: { columns: 2 } } },
      }),
  };
}

/** One demo file: slug, category, both names, price, both descriptions. */
export type DigitalItem = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];

/** A demo store of files, newest first, the first one featured. No ratings: a template shows no invented figures. */
export function digitalDemo(o: { folder: string; name: Localized; description: Localized; categories: readonly [id: string, ar: string, en: string][]; items: readonly DigitalItem[] }) {
  const demo = demoStore({
    name: o.name,
    description: o.description,
    categories: o.categories.map(([id, ar, en], i) => [id, ar, en, editionPhoto(o.folder, `scene-tile-${i + 1}`)]),
    products: o.items.map(([slug, category, ar, en, price, detailAr, detailEn], i): DemoProductRow => [slug, category, ar, en, editionPhoto(o.folder, slug), price, { description: L(detailAr, detailEn), isFeatured: i === 0 }]),
  });
  return { ...demo, products: demo.products.map((product) => ({ ...product, rating: null })) };
}
