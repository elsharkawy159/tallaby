/**
 * Tallaby Classic's page sections in Liquid (v11, ROADMAP F-143l / F-146h):
 * a faithful copy of v10's home, About, Contact, FAQ, Privacy and Terms
 * sections (spec `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`
 * §8: "converted last, as a faithful Liquid copy that looks the same"). Each
 * v10 library design is the kit section its Liquid library entry maps it to
 * (`docs/plans/liquid-library/*.md`), with that entry's look and Classic's own
 * copy, photos, links and lists; Classic's own page designs are the kit
 * sections closest to them, and the policy text is Classic's one bespoke
 * section (`./sections/policy.ts`).
 *
 * Kept as element trees, as on every Liquid theme: the header and the footer
 * (the seller's Header & footer page reaches tree chrome only, F-143i), the
 * product page (F-143h), and the two library product lists every theme keeps
 * on its home (`products-grid`: the home's main grid, which gets page numbers,
 * `templates/products-grid.test.ts`; `products-category-carousel`: the
 * store's first category), both exactly as in v10.
 *
 * Copy is true for any store: no offers, figures, addresses or hours. The
 * home's Liquid sections take the kit's ids (`tallaby-classic-hero`,
 * `-collections`, `-products`, `-newsletter`), as every theme's; the two tree
 * lists keep v10's ids. No React here.
 */
import type { SectionInstance } from "../../config/schema";
import type { Localized } from "../../core/types";
import { L } from "../../designs/_kit";
import { kitSections, type KitBlock } from "../kit/compose";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contact } from "../kit/sections/contact";
import { faq } from "../kit/sections/faq";
import { heroSlideshow } from "../kit/sections/hero-slideshow";
import { newsletter } from "../kit/sections/newsletter";
import { pageHeader } from "../kit/sections/page-header";
import { productsGrid } from "../kit/sections/products-grid";
import { richText } from "../kit/sections/rich-text";
import { LINKS } from "./_shared";
import { CLASSIC_PHOTOS } from "./photos";
import { classicPolicy } from "./sections/policy";

const KEY = "tallaby-classic";
// No shared section style: Classic keeps its captured v11 source byte for byte (CLAUDE.md rule 12).
const section = kitSections(KEY, { sectionStyle: false });

/** The local ids (after `tallaby-classic-`) of the Liquid sections a niche pack writes into (`./niche-content.ts`). */
export const CLASSIC_LIQUID_IDS = {
  hero: "hero",
  categories: "collections",
  newArrivals: "products",
  newsletter: "newsletter",
  aboutHeader: "about-header",
} as const;

export const classicLiquidId = (local: string): string => `${KEY}-${local}`;

// ── Home ──

type Slide = { eyebrow: Localized; heading: Localized; line: Localized; button: Localized; link: string; image: string; alt: Localized };

const slide = (s: Slide): KitBlock => ({
  type: "slide",
  settings: { image: s.image, image_alt: s.alt, eyebrow: s.eyebrow, heading: s.heading, line: s.line, button: s.button, link: s.link },
});

/** v10's `hero-carousel`: three full-width photo slides, each with its eyebrow, title, line and button (library entry `hero-carousel`). */
export const classicHeroSection = (): SectionInstance =>
  section(CLASSIC_LIQUID_IDS.hero, heroSlideshow(), { style: "overlay", height: "screen", controls: "bar", autoplay: true, interval: 6 }, [
    slide({
      eyebrow: L("أهلًا بك", "Welcome"),
      heading: L("كل ما تحتاجه في مكان واحد", "Everything you need, one place"),
      line: L("منتجات مختارة بعناية بتفاصيل واضحة.", "Carefully picked products with clear details."),
      button: L("تسوّق الآن", "Shop now"),
      link: LINKS.shop,
      image: CLASSIC_PHOTOS.heroGifts,
      alt: L("علب هدايا بشرايط على خلفية بيج", "Gift boxes with ribbons on a beige background"),
    }),
    slide({
      eyebrow: L("وصل حديثًا", "Just in"),
      heading: L("جديدنا وصل", "New arrivals are here"),
      line: L("أحدث المنتجات فور وصولها.", "The latest products, as soon as they arrive."),
      button: L("تصفّح الجديد", "See what's new"),
      link: LINKS.newest,
      image: CLASSIC_PHOTOS.heroParcel,
      alt: L("صندوق كرتون مفتوح على طاولة خشبية", "An open cardboard box on a wooden table"),
    }),
    slide({
      eyebrow: L("الأكثر طلبًا", "Most wanted"),
      heading: L("اختيارات عملائنا", "Our customers' favourites"),
      line: L("المنتجات الأكثر طلبًا في المتجر.", "The most-ordered products in the store."),
      button: L("تصفّح الأكثر مبيعًا", "See best sellers"),
      link: LINKS.bestSellers,
      image: CLASSIC_PHOTOS.heroBoxes,
      alt: L("علب هدايا ملونة على خلفية بيضاء", "Colourful gift boxes on a white background"),
    }),
  ]);

/** v10's `categories-photo-tiles`: four portrait photo tiles with the name and count on a fade (library entry `categories-photo-tiles`). `fillRows: false` keeps v11's captured source byte for byte. */
export const classicCategoriesSection = (): SectionInstance =>
  section(CLASSIC_LIQUID_IDS.categories, collectionGrid({ fillRows: false }), {
    layout: "grid",
    columns: 4,
    shape: "portrait",
    label: "fade",
    show_count: true,
    categories: { source: "all", limit: 4 },
    heading: L("تسوّق حسب القسم", "Shop by category"),
  });

/** v10's `products-rail` as new arrivals: the four newest on the tinted band, a rail on phones (library entry `products-rail`). `fitShortRows: false` keeps v11's captured source byte for byte. */
export const classicNewArrivalsSection = (): SectionInstance =>
  section(CLASSIC_LIQUID_IDS.newArrivals, productsGrid({ fitShortRows: false }), {
    layout: "grid-rail",
    columns: 4,
    tone: "shelf",
    card_style: "plain",
    photo_ratio: "portrait",
    show_sale: true,
    eyebrow: L("جديد", "New"),
    heading: L("وصل حديثًا", "New arrivals"),
    button: L("عرض الكل", "View all"),
    link: LINKS.newest,
    items: { source: "newest", limit: 4 },
  });

/** v10's `newsletter-big` on the pale `secondary` colour (library entry `newsletter-big`, tone `shelf` for v10's panel patch). */
export const classicNewsletterSection = (): SectionInstance =>
  section(CLASSIC_LIQUID_IDS.newsletter, newsletter(), {
    layout: "big",
    tone: "shelf",
    frame: "card",
    heading: L("اشترك في النشرة البريدية", "Subscribe to our newsletter"),
    line: L("لتصلك المنتجات الجديدة على بريدك الإلكتروني.", "Get new products in your inbox."),
    form: "newsletter",
  });

// ── Pages ──

/** v10's page header: the breadcrumb, the page title (its `h1`) and a short line, on the page (library entry `page-header`). */
const header = (id: string, title: Localized, line?: Localized): SectionInstance =>
  section(id, pageHeader(), { layout: "plain", tone: "page", show_crumbs: true, title, ...(line && { line }) });

export const classicAboutSections = (): SectionInstance[] => [
  header(CLASSIC_LIQUID_IDS.aboutHeader, L("من نحن", "About us"), L("تعرّف على متجرنا ومنتجاتنا.", "Get to know our store and our products.")),
  // v10's `tallaby-about-text`: a few words true for any store and a Contact us button, in one column at the start.
  section("about-text", richText(), {
    layout: "centered",
    tone: "page",
    align: "start",
    text: L(
      "أهلًا بك في متجرنا. تجد هنا منتجاتنا بصورها وأسعارها وتفاصيلها، ويمكنك الطلب في أي وقت.\nلأي سؤال عن منتج أو طلب، تواصل معنا.",
      "Welcome to our store. Here you will find our products with their photos, prices and details, and you can order at any time.\nFor any question about a product or an order, contact us.",
    ),
    button: L("تواصل معنا", "Contact us"),
    link: LINKS.contact,
    button_style: "button",
  }),
];

export const classicContactSections = (): SectionInstance[] => [
  header("contact-header", L("تواصل معنا", "Contact us"), L("تواصل معنا لأي سؤال عن منتج أو طلب.", "Contact us with any question about a product or an order.")),
  // v10's `tallaby-contact`: the contact form and the store's own WhatsApp, phone and email (read from the store; no typed address or hours).
  section("contact", contact({ storeAddress: false }), { layout: "classic", show_social: false, heading: L("أرسل لنا رسالة", "Send us a message"), form: "contact" }),
];

const question = (q: Localized, a: Localized): KitBlock => ({ type: "question", settings: { question: q, answer: a } });
const group = (title: Localized): KitBlock => ({ type: "group", settings: { title } });

export const classicFaqSections = (): SectionInstance[] => [
  header("faq-header", L("الأسئلة الشائعة", "Frequently asked questions"), L("إجابات سريعة عن الطلبات والتوصيل والاسترجاع والدفع.", "Quick answers about orders, delivery, returns and payment.")),
  // v10's `tallaby-faq`: the questions in three groups, then a help card with the store's WhatsApp and Contact us (library entry `faq-classic`).
  section(
    "faq",
    faq(),
    {
      layout: "grouped",
      open_first: false,
      link: LINKS.contact,
      help_heading: L("هل لديك سؤال آخر؟", "Still have a question?"),
      help_line: L("أرسل لنا رسالة وسنرد عليك.", "Message us and we will reply."),
      whatsapp_label: L("واتساب", "WhatsApp"),
      button: L("تواصل معنا", "Contact us"),
    },
    [
      group(L("الطلبات", "Orders")),
      question(L("كيف أعرف أن طلبي وصل؟", "How do I know my order went through?"), L("ستظهر لك صفحة تأكيد بعد إتمام الطلب.", "You see a confirmation page after you place your order.")),
      question(L("هل يمكنني تعديل طلبي أو إلغاؤه؟", "Can I change or cancel my order?"), L("تواصل معنا قبل شحن الطلب لتعديله أو إلغائه.", "Contact us before your order ships to change or cancel it.")),
      group(L("التوصيل", "Delivery")),
      question(L("كم تستغرق مدة التوصيل؟", "How long does delivery take?"), L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout.")),
      question(L("كيف أتابع طلبي؟", "How do I track my order?"), L("من صفحة طلباتي بعد تسجيل الدخول، أو من الرابط في رسالة التأكيد.", "From My orders after you sign in, or from the link in your confirmation message.")),
      group(L("الاسترجاع والدفع", "Returns and payment")),
      question(L("ما سياسة الاسترجاع؟", "What is your return policy?"), L("راجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "See the exchange and return policy page.")),
      question(L("ما طرق الدفع المتاحة؟", "Which payment methods do you accept?"), L("تظهر طرق الدفع المتاحة في صفحة الدفع.", "Available payment methods are shown at checkout.")),
    ],
  ),
];

const UPDATED = L("آخر تحديث: ١ سبتمبر ٢٠٢٦", "Last updated: 1 September 2026");
const part = (title: Localized, text: Localized): KitBlock => ({ type: "part", settings: { title, text } });

export const classicPrivacySections = (): SectionInstance[] => [
  header("privacy-header", L("سياسة الخصوصية", "Privacy Policy")),
  section("privacy", classicPolicy(), { updated: UPDATED }, [
    part(L("ما البيانات التي نجمعها", "What we collect"), L("اسمك ورقم هاتفك وبريدك الإلكتروني وعنوانك لتوصيل طلبك.", "Your name, phone, email and address so we can deliver your order.")),
    part(L("كيف نستخدمها", "How we use it"), L("فقط لتنفيذ الطلبات ومساعدتك، ولإرسال العروض إذا وافقت.", "Only to process orders, provide support and, if you agree, send offers.")),
    part(L("الدفع", "Payments"), L("يتعامل شريك الدفع مع بيانات البطاقة، ولا نطّلع عليها أو نحفظها.", "Card details are handled by our payment partner. We never see or store them.")),
    part(L("اختياراتك", "Your choices"), L("يمكنك أن تطلب منا في أي وقت تعديل بياناتك أو حذفها.", "Ask us anytime to update or delete your data.")),
  ]),
];

export const classicTermsSections = (): SectionInstance[] => [
  header("terms-header", L("الشروط والأحكام", "Terms & Conditions")),
  section("terms", classicPolicy(), { updated: UPDATED }, [
    part(L("استخدام المتجر", "Using this store"), L("بإتمام الطلب فإنك توافق على هذه الشروط. يُرجى قراءتها قبل الشراء.", "By placing an order you agree to these terms. Please read them before you buy.")),
    part(L("الأسعار والتوفر", "Prices and availability"), L("قد تتغير الأسعار. إذا نفد منتج بعد طلبك فسنتواصل معك ونرد أي مبلغ دفعته.", "Prices may change. If an item sells out after you order, we contact you and refund any payment.")),
    part(L("الطلبات", "Orders"), L("قد نؤكد الطلب بمكالمة أو رسالة، وقد نلغي الطلبات التي يتعذر تأكيدها.", "We may confirm orders by phone or message, and may cancel orders that cannot be confirmed.")),
    part(L("الشحن والاسترجاع", "Shipping and returns"), L("مصاريف ومدة التوصيل وشروط الاسترجاع موجودة في صفحتي الشحن والاسترجاع.", "Delivery fees, delivery times and return terms are on the shipping and returns pages.")),
  ]),
];
