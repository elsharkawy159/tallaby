/**
 * Yasmin: a flower shop (ROADMAP F-130). The first template whose page
 * sections are written by hand in Liquid (owner, 2026-12-04); the header,
 * footer, product page and the two sections that hold a form (contact,
 * newsletter) are library trees, because applying a template binds forms in
 * trees only (`prepareTemplateForStore`). No React here.
 */
import { getDesign } from "../../designs";
import { L } from "../../designs/_kit";
import { fromLibrary, type LibraryPatch } from "../_library";
import { libraryPages, liquidSection, placeLiquid, type LiquidPage } from "../_liquid";
import { libraryTemplate } from "../library-template";
import type { TemplateDefinition } from "../types";
import { ABOUT } from "./about";
import { CARE } from "./care";
import { COLLECTIONS } from "./collections";
import { CONTACT } from "./contact";
import { demo, description, name, photo } from "./demo";
import { FAQ } from "./faq";
import { HERO } from "./hero";
import { PRODUCTS } from "./products";
import { STORY } from "./story";

const section = liquidSection("yasmin");
const lib = (id: string, patch: LibraryPatch = {}) => fromLibrary("yasmin", getDesign(id)!, { corners: 0, ...patch });

/** Liquid sections, with library ones for forms and for what every home needs: a category carousel and a grid with page links. */
const pages: LiquidPage[] = [
  { slug: "home", name: L("الرئيسية", "Home"), sections: [
    section("hero", HERO, { wide: photo("scene-hero-wide"), tall: photo("scene-hero-tall") }),
    section("collections", COLLECTIONS), section("products", PRODUCTS),
    section("care", CARE, { photo: photo("scene-banner") }),
    lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
    section("story", STORY, { photo: photo("scene-story") }),
    lib("products-grid", { text: { "وصل حديثًا": L("كل المنتجات", "All products"), "أحدث المنتجات في المتجر.": L("باقات وعلب ورد وهدايا.", "Bouquets, rose boxes and gifts.") } }),
    lib("newsletter-centered"),
  ] },
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", ABOUT, { photo: photo("scene-story") })] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", CONTACT), lib("contact-form", {
    text: { "املأ البيانات وسنتواصل معك في أقرب وقت.": L("اكتب بياناتك ورسالتك.", "Write your details and your message.") },
    nodes: { "النقاط": { style: { hidden: true }, tablet: { hidden: true }, mobile: { hidden: true } } },
  })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", FAQ)] },
];

const brand = { "اسم متجرك": name, "م": L("ي", "Y") };
const base = libraryTemplate({
  key: "yasmin", version: 1, name, description, category: "handmade", style: ["luxe"], sortOrder: 1700,
  changelog: "Yasmin v1, hand-written Liquid florist catalogue.",
  palette: ["#faf7f0", "#501e32", "#f2e6e2", "#8a9b81"],
  colors: { primary: "#501e32", foreground: "#34242a", background: "#faf7f0", secondary: "#f2e6e2", accent: "#8a9b81", muted: "#655651", border: "#c5b6ad" },
  fonts: { heading: "Amiri", body: "IBM Plex Sans Arabic" }, radius: 0, containerMaxWidth: 1360,
  productStage: { ratio: "1:1", fit: "contain", padding: 0, background: "#ffffff" },
  lib: (id, patch = {}) => id === "product-main" ? lib(id, {
    ...patch, nodes: { ...patch.nodes, "زر الشراء": { props: { perks: false } }, "التفاصيل": { props: { showDelivery: false } } },
  }) : lib(id, patch),
  header: lib("header-ruled", {
    nodes: { "الشريط": { style: { radius: 0 } } },
    text: { ...brand, "العروض": L("العناية بالزهور", "Flower care") },
    links: { "/products": [undefined, "/faq", undefined, undefined] },
  }),
  footer: lib("footer-centered", {
    text: {
      ...brand, "مختارات بعناية لكل يوم.": description,
      "الشحن والتوصيل": L("كل المنتجات", "All products"), "الاسترجاع والاستبدال": L("تواصل معنا", "Contact"),
      "© ٢٠٢٦ اسم متجرك. كل الحقوق محفوظة.": L("© ٢٠٢٦ ياسمين. كل الحقوق محفوظة.", "© 2026 Yasmin. All rights reserved."),
    },
    links: { "/shipping": "/products", "/returns": "/contact" },
  }),
  pages: libraryPages(pages), demo,
});

export const YASMIN: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Cormorant Garamond";
    config.designSystem.motion = { reveal: false, hoverZoom: false };
    return placeLiquid(config, pages);
  },
};
