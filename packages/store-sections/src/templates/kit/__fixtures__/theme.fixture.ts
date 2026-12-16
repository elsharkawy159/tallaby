/**
 * A small Liquid theme for tests (`theme.test.ts`, `editions.test.ts`): the
 * kit header, hero, collections, products, a banner, the story, promises,
 * newsletter and footer, the three content pages, and the binds a real theme
 * would declare. Never registered in `CODE_TEMPLATES`. No React here.
 */
import { getDesign } from "../../../designs";
import { L } from "../../../designs/_kit";
import { fromLibrary, type LibraryPatch } from "../../_library";
import { TSHIRTS } from "../../editions/tshirts.fixture";
import type { LookDefaults } from "../../editions/types";
import { pexels } from "../../library-template";
import type { TemplateDemo } from "../../types";
import { aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, navBinds, newsletterBinds, productsBinds, promisesBinds, storyBinds } from "../bind";
import { kitSections } from "../compose";
import { aboutPage } from "../sections/about-page";
import { collectionGrid } from "../sections/collection-grid";
import { contactPage } from "../sections/contact-page";
import { faqPage } from "../sections/faq-page";
import { footerSection } from "../sections/footer";
import { headerSection } from "../sections/header";
import { heroSplit } from "../sections/hero-split";
import { newsletter } from "../sections/newsletter";
import { productsGrid } from "../sections/products-grid";
import { promises } from "../sections/promises";
import { story } from "../sections/story";
import { defineTheme, type ThemeSpec } from "../theme";

export const FIXTURE_KEY = "test-theme";
const radius = 4;

/** The t-shirt fixture's catalogue, its tiles as the categories' photos. */
const demo: TemplateDemo = { ...TSHIRTS.demo, categories: TSHIRTS.demo.categories.map((c, i) => ({ ...c, image: TSHIRTS.photos.tiles[i]! })) };

/** The theme's own content: every slot its binds read. */
export const FIXTURE_CONTENT: LookDefaults = {
  announcement: [L("شحن لكل المحافظات من متجر الاختبار", "Test shop ships to every governorate")],
  hero: { alt: L("رف ملابس الاختبار", "The test shop's rail"), title: L("قطع اختبار للأيام الطويلة", "Test pieces for long days"), line: L("سطر هيرو الاختبار.", "The test hero's line."), cta: L("تسوّق قطع الاختبار", "Shop the test pieces") },
  categories: { title: L("أقسام الاختبار", "Test departments"), line: L("سطر أقسام الاختبار.", "The test departments' line.") },
  products: { primary: { title: L("جديد الاختبار", "New in the test shop"), line: L("سطر منتجات الاختبار.", "The test products' line.") } },
  banner: { alt: L("صورة بانر الاختبار", "The test banner photo"), eyebrow: L("بانر الاختبار", "Test banner"), title: L("عنوان بانر الاختبار", "The test banner title"), line: L("سطر بانر الاختبار.", "The test banner line."), cta: L("زر بانر الاختبار", "Test banner button") },
  story: { alt: L("ورشة الاختبار", "The test workshop"), eyebrow: L("حكاية الاختبار", "Test story"), title: L("عنوان حكاية الاختبار", "The test story title"), text: L("نص حكاية الاختبار.", "The test story text."), cta: L("اقرأ حكاية الاختبار", "Read the test story") },
  promises: { title: L("وعود الاختبار", "Test promises"), line: L("سطر وعود الاختبار.", "The test promises' line.") },
  trust: [1, 2, 3, 4].map((n) => ({ title: L(`وعد الاختبار ${n}`, `Test promise ${n}`), line: L(`سطر وعد الاختبار ${n}.`, `Test promise line ${n}.`) })),
  newsletter: { title: L("نشرة الاختبار", "The test newsletter"), line: L("سطر نشرة الاختبار.", "The test newsletter line.") },
  footer: { line: L("سطر فوتر الاختبار.", "The test footer line.") },
  about: { line: L("سطر صفحة الاختبار.", "The test about line."), alt: L("صورة صفحة الاختبار", "The test about photo"), title: L("عن متجر الاختبار", "About the test shop"), text: L("نص صفحة الاختبار.", "The test about text.") },
  contact: { title: L("كلّم متجر الاختبار", "Talk to the test shop"), line: L("سطر تواصل الاختبار.", "The test contact line.") },
  faq: {
    line: L("سطر أسئلة الاختبار.", "The test FAQ line."),
    items: [1, 2, 3].map((n) => ({ question: L(`سؤال الاختبار ${n}؟`, `Test question ${n}?`), answer: L(`جواب الاختبار ${n}.`, `Test answer ${n}.`) })),
  },
  // The t-shirt fixture's own photos (no new stock photos).
  photos: { hero: { wide: pexels(27609337, 1600), tall: pexels(27609337, 1200) }, story: TSHIRTS.photos.story, about: TSHIRTS.photos.banner },
};

/**
 * The fixture's spec under another key (its sections placed with that key), so a test can define a
 * variant theme of it (`section-motion.test.ts`: a motion level). `FIXTURE_SPEC` is `fixtureSpec(FIXTURE_KEY)`.
 */
export function fixtureSpec(key: string): ThemeSpec {
  const section = kitSections(key);
  const lib = (id: string, patch: LibraryPatch = {}) => fromLibrary(key, getDesign(id)!, { corners: radius, ...patch });
  return {
    key,
    version: 1,
    name: L("ثيم التجربة", "Fixture theme"),
    description: L("ثيم صغير للاختبارات.", "A small theme for tests."),
    category: "fashion",
    style: ["minimal"],
    sortOrder: 1,
    changelog: "Fixture theme v1.",
    palette: ["#183954", "#fffdf8", "#abd3ed"],
    colors: { primary: "#183954", foreground: "#182f46", background: "#fffdf8", secondary: "#abd3ed", accent: "#f6df94", muted: "#364d60", border: "#b7c7d3" },
    fonts: { heading: "Reem Kufi", body: "Noto Sans Arabic" },
    radius,
    productStage: { ratio: "4:5", fit: "cover" },
    header: section("header", headerSection("bar"), { show_wishlist: true }),
    footer: footerSection("columns"),
    home: [
      section("hero", heroSplit(), { link: "/products" }),
      section("collections", collectionGrid(), { link: "/products" }),
      section("products", productsGrid(), { link: "/products?sort=newest" }),
      // Three across: a pack category holds at least three products, so its row is always full.
      lib("products-category-carousel", { nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
      section("feature", story({ mediaSide: "start" }), { link: "/products" }),
      // A generic shop label over the library grid: allowed because it is listed in `neutral`.
      lib("products-grid", { text: { "وصل حديثًا": L("كل المنتجات", "All products") } }),
      section("story", story(), { link: "/about" }),
      section("promises", promises()),
      section("newsletter", newsletter(), { form: "newsletter" }),
    ],
    pages: [
      { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
      { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
      { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
    ],
    demo,
    content: FIXTURE_CONTENT,
    neutral: ["products-grid.text.وصل حديثًا"],
    bind: {
      ...headerBinds(),
      ...navBinds(),
      ...heroBinds(),
      ...collectionBinds(),
      ...productsBinds(),
      ...bannerBinds("feature"),
      // The banner here shows the first category's photo.
      "feature.image": "photos.tiles.0",
      ...storyBinds(),
      ...promisesBinds(),
      ...newsletterBinds(),
      ...footerBinds(),
      ...aboutBinds(),
      ...contactBinds(),
      ...faqBinds(),
    },
  };
}

/** The spec, so tests can build variants of it with one thing changed. */
export const FIXTURE_SPEC: ThemeSpec = fixtureSpec(FIXTURE_KEY);

export const FIXTURE_THEME = defineTheme(FIXTURE_SPEC);
