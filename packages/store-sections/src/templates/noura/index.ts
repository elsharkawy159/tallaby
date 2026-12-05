/** F-131a. Store-owned catalogue data in Liquid, with bindable library forms and chrome. */
import type { SectionInstance } from "../../config/schema";
import type { Localized } from "../../core/types";
import { getDesign } from "../../designs";
import { L } from "../../designs/_kit";
import type { Design } from "../../designs/builder";
import { fromLibrary, type LibraryPatch } from "../_library";
import { liquidSection } from "../_liquid";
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

const section = liquidSection("noura");
const radius = 6;
const lib = (id: string, patch: LibraryPatch = {}) => fromLibrary("noura", getDesign(id)!, { corners: radius, ...patch });
const hidden = { style: { hidden: true }, tablet: { hidden: true }, mobile: { hidden: true } };
const brand = { "اسم متجرك": name, "م": L("ن", "N") };
const newsletter = lib("newsletter-classic", {
  form: "newsletter",
  text: { "اشترك في نشرتنا البريدية": L("النشرة البريدية", "Newsletter") },
  nodes: { "النشرة": { style: { background: "background" } } },
});
const contactForm = lib("contact-form", {
  form: "contact",
  text: { "املأ البيانات وسنتواصل معك في أقرب وقت.": L("اكتب بياناتك ورسالتك.", "Write your details and your message.") },
  nodes: {
    "النقاط": hidden,
    "النموذج": { style: { background: "background" } },
  },
});

const pages: { slug: string; name: Localized; build: () => SectionInstance[]; form?: Design }[] = [
  { slug: "home", name: L("الرئيسية", "Home"), build: () => [
    section("hero", HERO, { wide: photo("scene-hero-wide"), tall: photo("scene-hero-tall") }),
    section("collections", COLLECTIONS), section("products", PRODUCTS),
    section("care", CARE, { photo: photo("scene-banner") }), section("story", STORY, { photo: photo("scene-story") }),
  ], form: newsletter },
  { slug: "about", name: L("من نحن", "About us"), build: () => [section("about", ABOUT, { photo: photo("scene-story"), detail: photo("scene-tile-1") })] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), build: () => [section("contact", CONTACT)], form: contactForm },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), build: () => [section("faq", FAQ)] },
];

const base = libraryTemplate({
  key: "noura", version: 1, name, description, category: "fashion", style: ["minimal", "playful"], sortOrder: 0,
  changelog: "Noura v1, hand-written Liquid template for women's tops.",
  palette: ["#abd3ed", "#fffdf8", "#f6df94", "#ae6046"],
  colors: { primary: "#183954", foreground: "#182f46", background: "#fffdf8", secondary: "#abd3ed", accent: "#f6df94", muted: "#364d60", border: "#b7c7d3" },
  fonts: { heading: "Alexandria", body: "Almarai" }, radius, containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", padding: 0, background: "#ffffff" },
  productPage: { gallery: "end", thumbs: "side", surface: "shelf" },
  lib: (id, patch = {}) => id === "product-main" ? lib(id, {
    ...patch, nodes: { ...patch.nodes, "زر الشراء": { props: { perks: false } }, "التفاصيل": { props: { showDelivery: false } } },
  }) : lib(id, patch),
  header: lib("header-brand-bar", {
    text: brand,
  }),
  footer: lib("footer-line", {
    text: {
      ...brand, "الشحن والتوصيل": L("كل المنتجات", "All products"), "الاسترجاع والاستبدال": L("تواصل معنا", "Contact"),
      "© ٢٠٢٦ اسم متجرك. كل الحقوق محفوظة.": L("© نورة. كل الحقوق محفوظة.", "© Noura. All rights reserved."),
    },
    links: { "/shipping": "/products", "/returns": "/contact" },
    nodes: {
      "الفوتر": { style: { background: "accent" } }, "التواصل الاجتماعي": hidden,
      "رابط": { style: { minHeight: 44, paddingStart: 6, paddingEnd: 6 } },
    },
  }),
  pages: pages.map(({ slug, name, form }) => ({ slug, name, sections: form ? [form] : [] })), demo,
});

export const NOURA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.motion = { reveal: false, hoverZoom: false };
    for (const page of config.pages) {
      const authored = pages.find(item => item.slug === page.slug);
      if (authored) page.content.sections = [...authored.build(), ...page.content.sections];
    }
    return config;
  },
};
