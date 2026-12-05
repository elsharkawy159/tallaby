/**
 * Yasmin: a flower shop (ROADMAP F-130). The first template whose page
 * sections are written by hand in Liquid (owner, 2026-12-04); the header,
 * footer, product page and the two sections that hold a form (contact,
 * newsletter) are library trees, because applying a template binds forms in
 * trees only (`prepareTemplateForStore`). In no gallery yet: its
 * photos aren't uploaded, and the gallery preview doesn't draw code sections
 * (F-130c). No React here.
 */
import { normalizeCodeNodeProps } from "../../code/code-node";
import { splitSectionFile } from "../../code/section-file";
import type { SectionInstance } from "../../config/schema";
import type { Localized } from "../../core/types";
import { getDesign } from "../../designs";
import { L } from "../../designs/_kit";
import type { Design } from "../../designs/builder";
import { fromLibrary, type LibraryPatch } from "../_library";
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

function section(id: string, file: string, settings: Record<string, string> = {}): SectionInstance {
  const split = splitSectionFile(file);
  const normalized = normalizeCodeNodeProps({ ...split, settings });
  if (split.issues.length || normalized.issues.length) throw new Error(`Invalid Yasmin section: ${id}`);
  return {
    id: `yasmin-${id}`, sectionId: "custom-section", version: 1, props: {},
    componentTree: [{
      id: `section-${id}`, type: "section", props: {}, style: { paddingTop: 0, paddingBottom: 0 },
      children: [{ id: `code-${id}`, type: "code", props: normalized.props, children: [] }],
    }],
  };
}

const lib = (id: string, patch: LibraryPatch = {}) => fromLibrary("yasmin", getDesign(id)!, { corners: 0, ...patch });

/** Each page: its Liquid sections, then the library section that holds its form. */
const pages: { slug: string; name: Localized; build: () => SectionInstance[]; form?: () => Design }[] = [
  { slug: "home", name: L("الرئيسية", "Home"), build: () => [
    section("hero", HERO, { wide: photo("scene-hero-wide"), tall: photo("scene-hero-tall") }),
    section("collections", COLLECTIONS), section("products", PRODUCTS),
    section("care", CARE, { photo: photo("scene-banner") }), section("story", STORY, { photo: photo("scene-story") }),
  ], form: () => lib("newsletter-centered", { nodes: { "النشرة": { style: { background: "background" } } } }) },
  { slug: "about", name: L("من نحن", "About us"), build: () => [section("about", ABOUT, { photo: photo("scene-story") })] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), build: () => [section("contact", CONTACT)], form: () => lib("contact-form", {
    text: { "املأ البيانات وسنتواصل معك في أقرب وقت.": L("اكتب بياناتك ورسالتك.", "Write your details and your message.") },
    nodes: { "النقاط": { style: { hidden: true }, tablet: { hidden: true }, mobile: { hidden: true } } },
  }) },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), build: () => [section("faq", FAQ)] },
];

const brand = { "اسم متجرك": name, "م": L("ي", "Y") };
const base = libraryTemplate({
  key: "yasmin", version: 1, name, description, category: "handmade", style: ["luxe"], sortOrder: 0,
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
  pages: pages.map(({ slug, name, form }) => ({ slug, name, sections: form ? [form()] : [] })), demo,
});

export const YASMIN: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Cormorant Garamond";
    config.designSystem.motion = { reveal: false, hoverZoom: false };
    for (const page of config.pages) {
      const authored = pages.find(item => item.slug === page.slug);
      if (authored) page.content.sections = [...authored.build(), ...page.content.sections];
    }
    return config;
  },
};
