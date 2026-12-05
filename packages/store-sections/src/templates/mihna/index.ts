/**
 * Mihna: scrubs, lab coats, kitchen and work uniforms (ROADMAP F-131c). Page
 * sections are hand-written Liquid like Yasmin and Noura; the header, footer,
 * product page, newsletter and contact form stay library trees, because
 * applying a template binds forms in trees only (`prepareTemplateForStore`).
 * Built, not released: no niche row and no `CODE_TEMPLATES` entry yet.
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
import { FIT } from "./fit";
import { HERO } from "./hero";
import { PRODUCTS } from "./products";
import { STORY } from "./story";

const section = liquidSection("mihna");
const radius = 2;
const lib = (id: string, patch: LibraryPatch = {}) => fromLibrary("mihna", getDesign(id)!, { corners: radius, ...patch });
const hidden = { style: { hidden: true }, tablet: { hidden: true }, mobile: { hidden: true } };
const brand = { "اسم متجرك": name, "م": L("م", "M") };

const pages: LiquidPage[] = [
  { slug: "home", name: L("الرئيسية", "Home"), sections: [
    section("hero", HERO, { wide: photo("scene-hero-wide"), tall: photo("scene-hero-tall") }),
    section("collections", COLLECTIONS), section("products", PRODUCTS),
    // The trade's own section, and the photo break between the two product sections.
    section("fit", FIT, { photo: photo("scene-banner") }),
    lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
    section("story", STORY, { photo: photo("scene-story") }),
    lib("products-grid", { text: { "وصل حديثًا": L("كل الأزياء", "All uniforms"), "أحدث المنتجات في المتجر.": L("سكراب وبالطو وأزياء المطبخ والعمل.", "Scrubs, lab coats, kitchen and work wear.") } }),
    lib("newsletter-strip", {
      form: "newsletter",
      text: {
        "اعرف الجديد أولًا": L("النشرة البريدية", "Newsletter"),
        "أحدث المجموعات في بريدك الإلكتروني.": L("الأزياء الجديدة في بريدك الإلكتروني.", "New uniforms in your inbox."),
      },
    }),
  ] },
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", ABOUT, { photo: photo("scene-story"), detail: photo("scene-tile-2") })] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", CONTACT), lib("contact-form", {
    form: "contact",
    text: { "املأ البيانات وسنتواصل معك في أقرب وقت.": L("اكتب بياناتك ورسالتك.", "Write your details and your message.") },
    nodes: { "النقاط": hidden, "النموذج": { style: { background: "background" } } },
  })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", FAQ)] },
];

const base = libraryTemplate({
  key: "mihna", version: 1, name, description, category: "fashion", style: ["minimal"], sortOrder: 1920,
  changelog: "Mihna v1, hand-written Liquid template for scrubs and work uniforms.",
  palette: ["#fbfcfc", "#0d5c63", "#14233b", "#e9eef0"],
  colors: { primary: "#0d5c63", foreground: "#14233b", background: "#fbfcfc", secondary: "#e9eef0", accent: "#d3e8e6", muted: "#465868", border: "#c3cfd4" },
  fonts: { heading: "Readex Pro", body: "IBM Plex Sans Arabic" }, radius, containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", padding: 0, background: "#ffffff" },
  productPage: { gallery: "start", thumbs: "bottom", surface: "flat" },
  lib: (id, patch = {}) => id === "product-main" ? lib(id, {
    ...patch, nodes: { ...patch.nodes, "زر الشراء": { props: { perks: false } }, "التفاصيل": { props: { showDelivery: false } } },
  }) : lib(id, patch),
  header: lib("header-line", {
    text: { ...brand, "العروض": L("وصل حديثًا", "New in"), "المدونة": L("الأسئلة الشائعة", "FAQ") },
    links: { "/blog": "/faq" },
  }),
  footer: lib("footer-dark-bar", {
    text: {
      "اسم متجرك": name, "الشحن والتوصيل": L("كل المنتجات", "All products"), "الاسترجاع والاستبدال": L("تواصل معنا", "Contact"),
      "© ٢٠٢٦ اسم متجرك. كل الحقوق محفوظة.": L("© مهنة. كل الحقوق محفوظة.", "© Mihna. All rights reserved."),
    },
    links: { "/shipping": "/products", "/returns": "/contact" },
    nodes: { "رابط": { style: { minHeight: 44, paddingStart: 6, paddingEnd: 6 } } },
  }),
  pages: libraryPages(pages), demo,
});

export const MIHNA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.motion = { reveal: false, hoverZoom: false };
    return placeLiquid(config, pages);
  },
};
