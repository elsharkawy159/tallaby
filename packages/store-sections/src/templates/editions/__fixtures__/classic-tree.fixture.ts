/**
 * A tree template for tests (never registered in `CODE_TEMPLATES`): Tallaby
 * Classic v10 as it was before Classic became Liquid (v11, ROADMAP F-143l /
 * F-146h). Tests that used Classic as a generic element-tree subject (a tree
 * home with a hero carousel, the "dark copy" traits check, ...) read it from
 * here, as others read `bombi-tree.fixture.ts` and `darraga-tree.fixture.ts`.
 *
 * It keeps Classic's key and version 10 so it still builds byte for byte the
 * output captured before F-139 (`../../classic/__fixtures__/tallaby-classic.v10.json`,
 * `../../classic/niche-content.test.ts`). Its designs are Classic's own: they
 * stay in `CLASSIC_DESIGNS` for the stores that hold them. The code below is
 * v10's `classicConfig` and `CLASSIC`, unchanged except for its export names
 * and its import paths.
 */
import { SITE_CONFIG_VERSION, type SiteConfig, type SitePage } from "../../../config/schema";
import { instantiateDesign, type Design } from "../../../designs/builder";
import { PRODUCT_PAGE_NAME, productSitePage } from "../../_product-page";
import type { TemplateDefinition } from "../../types";
import { CLASSIC_DESIGNS } from "../../classic";
import { classicFooter, classicHeader } from "../../classic/chrome";
import { CLASSIC_DEMO } from "../../classic/demo";
import { CLASSIC_HOME } from "../../classic/home-library";
import {
  classicAboutHeader,
  classicAboutText,
  classicContact,
  classicContactHeader,
  classicFaq,
  classicFaqHeader,
  classicPrivacy,
  classicPrivacyHeader,
  classicTerms,
  classicTermsHeader,
} from "../../classic/pages";
import { CLASSIC_PRODUCT } from "../../classic/product";

export const CLASSIC_TREE_KEY = "tallaby-classic";

const PRODUCT_STAGE = { ratio: "1:1", fit: "cover" } as const;

const section = (design: Design) => instantiateDesign(design, { id: design.id, defaultLocale: "ar" });

const page = (slug: string, name: string, designs: readonly Design[], seo: SitePage["seo"] = {}, o: { isHome?: boolean; showInNav?: boolean } = {}): SitePage => ({
  slug,
  isHome: o.isHome ?? false,
  name,
  showInNav: o.showInNav ?? true,
  seo,
  content: { sections: designs.map(section) },
});

export function classicTreeConfig(): SiteConfig {
  return {
    schemaVersion: SITE_CONFIG_VERSION,
    designSystem: {
      colors: {
        primary: "#145163",
        secondary: "#eef3f3",
        background: "#ffffff",
        foreground: "#1b2629",
        muted: "#5b6a6f",
        border: "#e5e1db",
        accent: "#fdad28",
      },
      typography: { headingFont: "Readex Pro", bodyFont: "Readex Pro" },
      spacing: { borderRadius: 16, containerMaxWidth: 1440, productStage: PRODUCT_STAGE },
    },
    header: section(classicHeader),
    footer: section(classicFooter),
    settings: { defaultLocale: "ar", locales: ["ar", "en"] },
    pages: [
      page("home", "الرئيسية", CLASSIC_HOME, {}, { isHome: true }),
      page("about", "من نحن", [classicAboutHeader, classicAboutText], {
        title: "من نحن",
        description: "تعرّف على متجرنا ومنتجاتنا.",
      }, { showInNav: false }),
      page("contact", "تواصل معنا", [classicContactHeader, classicContact], {
        title: "تواصل معنا",
        description: "تواصل معنا لأي سؤال عن منتج أو طلب.",
      }),
      page("faq", "الأسئلة الشائعة", [classicFaqHeader, classicFaq], {
        title: "الأسئلة الشائعة",
        description: "إجابات سريعة عن الطلبات والتوصيل والاسترجاع والدفع.",
      }),
      page("privacy", "سياسة الخصوصية", [classicPrivacyHeader, classicPrivacy], { title: "سياسة الخصوصية" }, { showInNav: false }),
      page("terms", "الشروط والأحكام", [classicTermsHeader, classicTerms], { title: "الشروط والأحكام" }, { showInNav: false }),
      productSitePage(CLASSIC_PRODUCT),
    ],
  };
}

export const CLASSIC_TREE: TemplateDefinition = {
  key: CLASSIC_TREE_KEY,
  version: 10,
  isDefault: true,
  folder: "classic",
  name: { ar: "طلبي الكلاسيكي", en: "Tallaby Classic" },
  description: {
    ar: "القالب الافتراضي: بسيط وعصري، بألوان هادئة وكروت مدوّرة. ست صفحات جاهزة لأي نوع متجر.",
    en: "The default template: simple and modern, with calm colours and rounded cards. Six ready pages for any kind of store.",
  },
  category: "general",
  style: ["classic", "minimal"],
  sortOrder: 0,
  changelog: "Tallaby Classic v10: a simpler home, a short About page, and no made-up address or hours on Contact",
  palette: ["#f7f6f2", "#eef3f3", "#fdad28", "#145163"],
  config: classicTreeConfig,
  pageNames: {
    home: { ar: "الرئيسية", en: "Home" },
    about: { ar: "من نحن", en: "About us" },
    contact: { ar: "تواصل معنا", en: "Contact us" },
    faq: { ar: "الأسئلة الشائعة", en: "FAQs" },
    privacy: { ar: "سياسة الخصوصية", en: "Privacy Policy" },
    terms: { ar: "الشروط والأحكام", en: "Terms & Conditions" },
    product: PRODUCT_PAGE_NAME,
  },
  demo: CLASSIC_DEMO,
  designs: CLASSIC_DESIGNS,
};
