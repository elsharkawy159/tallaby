import { getDesign } from "../../designs";
import { L } from "../../designs/_kit";
import { fromLibrary, type LibraryPatch } from "../_library";
import { libraryPages, liquidSection, placeLiquid, type LiquidPage } from "../_liquid";
import { LANDING_CATEGORY } from "../editions/landing-templates";
import { libraryTemplate } from "../library-template";
import type { TemplateDefinition } from "../types";
import { ABOUT } from "./about";
import { BENEFITS } from "./benefits";
import { BUY } from "./buy";
import { CLOSING } from "./closing";
import { COMPARE } from "./compare";
import { CONTACT } from "./contact";
import { demo, description, name, photo } from "./demo";
import { FAQ } from "./faq";
import { FAQ_PAGE } from "./faq-page";
import { HERO } from "./hero";
import { INSIDE } from "./inside";
import { PROBLEM } from "./problem";
import { REVIEWS } from "./reviews";
import { TRAITS } from "./traits";

const section = liquidSection("khodra");
const radius = 4;
const lib = (id: string, patch: LibraryPatch = {}) => fromLibrary("khodra", getDesign(id)!, { corners: radius, ...patch });
const hidden = { style: { hidden: true }, tablet: { hidden: true }, mobile: { hidden: true } };

const pages: LiquidPage[] = [
  { slug: "home", name: L("الرئيسية", "Home"), sections: [
    section("hero", HERO, { wide: photo("scene-hero-wide"), tall: photo("scene-hero-tall") }),
    section("traits", TRAITS),
    section("problem", PROBLEM),
    section("benefits", BENEFITS, { photo0: photo("scene-benefit-1"), photo1: photo("scene-benefit-2"), photo2: photo("scene-benefit-3") }),
    section("inside", INSIDE, {
      photo0: photo("ing-spinach"), photo1: photo("ing-kale"), photo2: photo("ing-apple"),
      photo3: photo("ing-ginger"), photo4: photo("ing-mint"), photo5: photo("ing-chia"),
    }),
    { ...section("buy", BUY), style: { shell: { anchor: "buy" } } },
    section("compare", COMPARE),
    section("reviews", REVIEWS),
    section("faq-home", FAQ),
    section("closing", CLOSING, { photo: photo("scene-banner") }),
    lib("newsletter-ruled", {
      form: "newsletter",
      text: {
        "اشترك في نشرتنا البريدية": L("النشرة البريدية", "Newsletter"),
        "كن أول من يعرف بالمنتجات الجديدة.": L("تصلك أخبار النكهات الجديدة عبر البريد الإلكتروني.", "New flavours, by email."),
      },
    }),
  ] },
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", ABOUT, { photo: photo("scene-story") })] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", CONTACT), lib("contact-form", {
    form: "contact",
    text: { "املأ البيانات وسنتواصل معك في أقرب وقت.": L("اكتب بياناتك ورسالتك.", "Write your details and your message.") },
    nodes: { "النقاط": hidden, "النموذج": { style: { background: "background" } } },
  })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", FAQ_PAGE)] },
];

const base = libraryTemplate({
  key: "khodra", version: 1, name, description, category: LANDING_CATEGORY, style: ["luxe", "minimal"], sortOrder: 1900,
  changelog: "Khodra v1, a single-product greens drink landing page.",
  palette: ["#faf8ef", "#346519", "#193d2d", "#b2ce76"],
  colors: { primary: "#253f32", foreground: "#193d2d", background: "#faf8ef", secondary: "#e9e5d8", accent: "#346519", muted: "#475746", border: "#bcbfac" },
  fonts: { heading: "Alexandria", body: "Cairo" }, radius, containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", padding: 0, background: "#ffffff" },
  productPage: { gallery: "start", thumbs: "bottom", surface: "flat", band: "paper" },
  lib: (id, patch = {}) => id === "product-main" ? lib(id, {
    ...patch, nodes: { ...patch.nodes, "زر الشراء": { props: { perks: false } }, "التفاصيل": { props: { showDelivery: false } } },
  }) : lib(id, patch),
  header: lib("header-centered", {
    text: {
      "اسم متجرك": name, "مختارات بعناية": L("مشروب الخضراوات", "Greens drink"),
      "المتجر": L("كل المنتجات", "All products"), "العروض": L("وصل حديثًا", "New in"), "المدونة": L("الأسئلة الشائعة", "FAQ"),
    },
    links: { "/blog": "/faq" },
  }),
  footer: lib("footer-dark-bar", {
    text: {
      "اسم متجرك": name, "الشحن والتوصيل": L("كل المنتجات", "All products"), "الاسترجاع والاستبدال": L("تواصل معنا", "Contact"),
      "© ٢٠٢٦ اسم متجرك. كل الحقوق محفوظة.": L("© خضرة. كل الحقوق محفوظة.", "© Khodra. All rights reserved."),
    },
    links: { "/shipping": "/products", "/returns": "/contact" },
    nodes: { "رابط": { style: { minHeight: 44, paddingStart: 6, paddingEnd: 6 } } },
  }),
  pages: libraryPages(pages), demo,
});

export const KHODRA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.motion = { reveal: false, hoverZoom: false };
    return placeLiquid(config, pages);
  },
};
