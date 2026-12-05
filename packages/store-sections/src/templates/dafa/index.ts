/**
 * Dafa: winter coats, jackets, knitwear, scarves and hats (ROADMAP F-131b).
 * Page sections are hand-written Liquid like Yasmin and Noura; the header,
 * footer, product page, contact form and newsletter stay library trees,
 * because applying a template binds forms in trees only. Its own section: a
 * fabric guide (wool, knit, quilted, faux suede) drawn as stitched care labels.
 */
import { getDesign } from "../../designs";
import { L } from "../../designs/_kit";
import { fromLibrary, type LibraryPatch } from "../_library";
import { libraryPages, liquidSection, placeLiquid, type LiquidPage } from "../_liquid";
import { libraryTemplate } from "../library-template";
import type { TemplateDefinition } from "../types";
import { ABOUT } from "./about";
import { COLLECTIONS } from "./collections";
import { CONTACT } from "./contact";
import { demo, description, name, photo } from "./demo";
import { FABRICS } from "./fabrics";
import { FAQ } from "./faq";
import { HERO } from "./hero";
import { PRODUCTS } from "./products";
import { STORY } from "./story";

const section = liquidSection("dafa");
const radius = 4;
const lib = (id: string, patch: LibraryPatch = {}) => fromLibrary("dafa", getDesign(id)!, { corners: radius, ...patch });
const hidden = { style: { hidden: true }, tablet: { hidden: true }, mobile: { hidden: true } };

const pages: LiquidPage[] = [
  { slug: "home", name: L("الرئيسية", "Home"), sections: [
    section("hero", HERO, { wide: photo("scene-hero-wide"), tall: photo("scene-hero-tall") }),
    section("collections", COLLECTIONS), section("products", PRODUCTS),
    // What a winter shop is asked most: which fabric keeps you warm and how to look after it.
    section("fabrics", FABRICS, { photo: photo("scene-banner") }),
    lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
    section("story", STORY, { photo: photo("scene-story") }),
    lib("products-grid", { text: { "وصل حديثًا": L("كل المنتجات", "All products"), "أحدث المنتجات في المتجر.": L("معاطف وجواكت وتريكو وأوشحة.", "Coats, jackets, knitwear and scarves.") } }),
    lib("newsletter-ruled", {
      form: "newsletter",
      text: {
        "اشترك في نشرتنا البريدية": L("النشرة البريدية", "Newsletter"),
        "كن أول من يعرف بالمنتجات الجديدة.": L("نرسل لك أخبار المعاطف والتريكو الجديدة.", "News of new coats and knitwear, by email."),
      },
    }),
  ] },
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", ABOUT, { photo: photo("scene-story"), detail: photo("scene-tile-3") })] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", CONTACT), lib("contact-form", {
    form: "contact",
    text: { "املأ البيانات وسنتواصل معك في أقرب وقت.": L("اكتب بياناتك ورسالتك.", "Write your details and your message.") },
    nodes: { "النقاط": hidden, "النموذج": { style: { background: "background" } } },
  })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", FAQ)] },
];

const base = libraryTemplate({
  key: "dafa", version: 1, name, description, category: "fashion", style: ["luxe", "minimal"], sortOrder: 1900,
  changelog: "Dafa v1, hand-written Liquid template for winter wear.",
  palette: ["#f1ebe1", "#2f4a3a", "#2b2724", "#a87a4b"],
  colors: { primary: "#2f4a3a", foreground: "#2b2724", background: "#f1ebe1", secondary: "#e4d6c1", accent: "#a87a4b", muted: "#594e44", border: "#c9baa4" },
  fonts: { heading: "Markazi Text", body: "Mada" }, radius, containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", padding: 0, background: "#ffffff" },
  productPage: { gallery: "start", thumbs: "bottom", surface: "flat", band: "paper" },
  lib: (id, patch = {}) => id === "product-main" ? lib(id, {
    ...patch, nodes: { ...patch.nodes, "زر الشراء": { props: { perks: false } }, "التفاصيل": { props: { showDelivery: false } } },
  }) : lib(id, patch),
  header: lib("header-centered", {
    text: {
      "اسم متجرك": name, "مختارات بعناية": L("ملابس الشتاء", "Winter wear"),
      "المتجر": L("كل المنتجات", "All products"), "العروض": L("وصل حديثًا", "New in"), "المدونة": L("الأسئلة الشائعة", "FAQ"),
    },
    links: { "/blog": "/faq" },
  }),
  footer: lib("footer-dark-bar", {
    text: {
      "اسم متجرك": name, "الشحن والتوصيل": L("كل المنتجات", "All products"), "الاسترجاع والاستبدال": L("تواصل معنا", "Contact"),
      "© ٢٠٢٦ اسم متجرك. كل الحقوق محفوظة.": L("© دفا. كل الحقوق محفوظة.", "© Dafa. All rights reserved."),
    },
    links: { "/shipping": "/products", "/returns": "/contact" },
    nodes: { "رابط": { style: { minHeight: 44, paddingStart: 6, paddingEnd: 6 } } },
  }),
  pages: libraryPages(pages), demo,
});

export const DAFA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.motion = { reveal: false, hoverZoom: false };
    return placeLiquid(config, pages);
  },
};
