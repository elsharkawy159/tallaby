/**
 * Kotshena's home, pages and binds: structure and the settings true for every
 * store. The copy lives in `CONTENT` (demo.ts) and reaches a section through
 * `BIND`.
 *
 * Home, eight sections:
 *   1. hero          the promise on the brand colour, a question card over two card backs (sections/hero.ts)
 *   2. collections   who is playing: six kinds, landscape covers, three across
 *   3. products      the four newest (journey), framed cards on the square stage
 *   4. deck          THE DECK, the signature (sections/deck.ts): cards to turn over, then links to the first categories
 *   5. products-category-carousel   the store's 4th category (printables), three across (library)
 *   6. steps         how the file arrives, true of every digital product on the platform
 *   7. products-grid the next four newest (library grid)
 *   8. newsletter    last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, stepsBinds, type Bind } from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { themeLib, type ThemeSection } from "../kit/theme";
import { deck, DECK_CARDS } from "./sections/deck";
import { cardHero } from "./sections/hero";
import { KOTSHENA_KEY, RADIUS } from "./theme";

const section = kitSections(KOTSHENA_KEY);
const lib = themeLib(KOTSHENA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

// The account and the language sit in the footer (and the phone's bottom bar), so the header stays one row on a phone.
export const HEADER = section("header", headerSection("bar"), { show_account: false, show_language: false });
export const FOOTER = section("footer", footerSection("brand"), { show_account: true });

export const HOME: readonly ThemeSection[] = [
  section("hero", cardHero(), { link: SHOP, tone: "brand" }),
  section("collections", collectionGrid({ columns: 3 }), { link: SHOP, layout: "grid", columns: 3, shape: "landscape", label: "below", categories: { source: "all", limit: 6 } }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "stage" }),
  section("deck", deck(), { tone: "accent" }),
  // The store's 4th category at most, so a store with only four still fills the row; none of it is in either grid.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("steps", steps()),
  // The next four newest: never one of the main grid's.
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("المزيد من الجديد", "More new arrivals"), "أحدث المنتجات في المتجر.": L("أُضيفت إلى المتجر مؤخرًا.", "Recently added to the shop.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", tone: "shelf", frame: "band" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/** Slot → setting: the kit's binds, and the theme's own cards as optional `custom` slots (a pack without them shows none). */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.card_text": optional("custom.hero-card"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "deck.heading": optional("custom.deck-title"),
  "deck.line": optional("custom.deck-line"),
  "deck.more": optional("custom.deck-more"),
  ...Object.fromEntries(
    Array.from({ length: DECK_CARDS }, (_, i) => i).flatMap((i) => [
      [`deck.card.${i}.text`, optional(`custom.card-${i + 1}`)],
      [`deck.card.${i}.label`, optional(`custom.card-${i + 1}-label`)],
    ]),
  ),
  ...stepsBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
