/**
 * Jouri (owner request, 2026-12-08): a women's boutique for abayas, sets,
 * jeans and home wear, after the khan-wrd store's EasyOrders look: a
 * full-bleed hero, four large category tiles, a four-card row, quick
 * questions, a category row, the shop story and a photo sign-up. Hand-written
 * Liquid sections with library chrome, forms and product lists; photos by Codex.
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
import { FAQ } from "./faq";
import { HERO } from "./hero";
import { PRODUCTS } from "./products";
import { QUESTIONS } from "./questions";
import { STORY } from "./story";

const section = liquidSection("jouri");
const radius = 4;
const lib = (id: string, patch: LibraryPatch = {}) => fromLibrary("jouri", getDesign(id)!, { corners: radius, ...patch });
const brand = { "اسم متجرك": name };
const hidden = { style: { hidden: true }, tablet: { hidden: true }, mobile: { hidden: true } };
const newsletter = lib("newsletter-banner", { form: "newsletter", photo: [undefined, undefined, undefined, undefined, photo("scene-banner-v2")] });
const contactForm = lib("contact-form", {
  form: "contact",
  text: { "املأ البيانات وسنتواصل معك في أقرب وقت.": L("اكتب بياناتك ورسالتك.", "Write your details and your message.") },
  nodes: { "النقاط": hidden },
});

const pages: LiquidPage[] = [
  { slug: "home", name: L("الرئيسية", "Home"), sections: [
    section("hero", HERO, { wide: photo("scene-hero-wide-v2"), tall: photo("scene-hero-tall-v2") }),
    section("collections", COLLECTIONS),
    section("products", PRODUCTS),
    section("questions", QUESTIONS),
    // New in the sets: the row under the questions, as the boutique it follows.
    lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
    section("story", STORY, { photo: photo("scene-story-v2") }),
    lib("products-grid", { text: { "وصل حديثًا": L("كل المنتجات", "All products"), "أحدث المنتجات في المتجر.": L("عبايات وأطقم وجينز وملابس بيتي.", "Abayas, sets, jeans and home wear.") } }),
    newsletter,
  ] },
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", ABOUT, { photo: photo("scene-hero-wide-v2"), detail: photo("scene-story-v2") })] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", CONTACT), contactForm] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", FAQ)] },
];

const base = libraryTemplate({
  key: "jouri", version: 1, name, description, category: "fashion", style: ["luxe", "minimal"], sortOrder: 1830,
  changelog: "Jouri v1, hand-written Liquid template for a women's boutique.",
  palette: ["#591D25", "#ffffff", "#EFE6E3", "#B4585C"],
  colors: { primary: "#591D25", foreground: "#2A1A1D", background: "#ffffff", secondary: "#EFE6E3", accent: "#B4585C", muted: "#6E5A5D", border: "#E7DFDC" },
  fonts: { heading: "El Messiri", body: "Tajawal" }, radius, containerMaxWidth: 1440,
  productStage: { ratio: "3:4", fit: "cover", padding: 0, background: "#EFE6E3" },
  productPage: { gallery: "end", thumbs: "side", surface: "shelf" },
  lib: (id, patch = {}) => id === "product-main" ? lib(id, {
    ...patch, nodes: { ...patch.nodes, "زر الشراء": { props: { perks: false } }, "التفاصيل": { props: { showDelivery: false } } },
  }) : lib(id, patch),
  header: lib("header-centered-ticker", {
    text: {
      ...brand,
      "الدفع عند الاستلام": L("عبايات وأطقم وجينز وملابس بيتي", "Abayas, sets, jeans and home wear"),
    },
    nodes: { "شريط الإعلان": { style: { background: "primary" } } },
  }),
  // No demo address or opening hours: the contact column stays hidden (the contact page has the store's own details).
  footer: lib("footer-classic", { text: brand, nodes: { "التواصل": hidden } }),
  pages: libraryPages(pages), demo,
});

export const JOURI: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.motion = { reveal: false, hoverZoom: false };
    return placeLiquid(config, pages);
  },
};
