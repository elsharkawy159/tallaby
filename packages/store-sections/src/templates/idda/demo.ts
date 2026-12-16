/**
 * Idda's demo store and its own content (`idda`, the tools and hardware
 * niche's native theme, no pack): Mesmar, a tools shop of power tools, hand
 * tools, measuring and electrical, storage and safety.
 *
 * Photos: generated with Codex on 2026-12-16 from the niche's brief in
 * `docs/systems/editions-photos.md` ("tools-hardware"), with the theme's
 * palette (safety yellow, charcoal, steel, concrete, plywood) and the rule
 * "unbranded, no logos, model numbers or measurement markings"; every image
 * checked by eye (no people or hands, no text, numbers or marks, white
 * packshot backgrounds). In library-media `editions/tools-hardware/`:
 * twelve 1:1 packshots on white (three per category), the poster's workbench
 * (`scene-hero-wide`), the four category tiles (`scene-tile-1` … `-4`, 3:4),
 * the shop's shelves (`scene-story`), the long workbench beside the power tools
 * (`scene-banner`, 21:9) and the drill on plywood offcuts on the About page
 * (`scene-hero-tall`, 4:5). No photo is used twice.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the tools only; no specs, wattages, warranties, certifications,
 * delivery or returns promises, ratings or counts. `sold90` only orders the
 * best sellers; it is never shown. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

export const NICHE = "tools-hardware";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Mesmar's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("صور وتفاصيل كل أداة في صفحتها", "Every tool's photos and details are on its page"),
    L("عدد كهربائية ويدوية وأدوات قياس", "Power tools, hand tools and measuring tools"),
    L("تواصل معنا لأي سؤال عن أداة", "Contact us with any question about a tool"),
  ],
  hero: {
    alt: L("مثقاب لاسلكي وصندوق عدة على طاولة عمل", "A cordless drill and a tool box on a workbench"),
    eyebrow: L("للورشة والبيت", "For the workshop and the home"),
    title: L("عدد وأدوات", "Tools and hardware"),
    line: L("مثاقب وجلّاخات ومفكات وأدوات قياس وصناديق عدة.", "Drills, grinders, screwdrivers, measuring tools and tool boxes."),
    cta: L("تسوّق العدد", "Shop tools"),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("كل أداة في مكانها.", "Every tool in its place."),
  },
  products: {
    primary: {
      title: L("الأكثر طلبًا", "Most ordered"),
      line: L("أكثر العدد طلبًا في المتجر.", "The tools customers order most."),
    },
  },
  story: {
    alt: L("رفوف متجر عدد عليها علب ومسامير وأسلاك", "Shop shelves with boxes, screws and cables"),
    eyebrow: L("في كل منتج", "On every product"),
    title: L("صور واضحة وتفاصيل دقيقة", "Clear photos, exact details"),
    text: L(
      "لكل أداة صفحة بصورها وتفاصيلها، لتختار ما يناسب عملك.",
      "Every tool has a page with its photos and details, so you can pick what fits the job.",
    ),
    cta: L("تصفّح المنتجات", "Browse products"),
  },
  // The power tools panel beside its slim rows (the kit's banner slots and the wide workbench photo).
  banner: {
    alt: L("طاولة عمل عليها عدد مصفوفة في صف", "A workbench with tools laid out in a row"),
    title: L("عدد كهربائية", "Power tools"),
    line: L("مثاقب وجلّاخات ومناشير للورشة والبيت.", "Drills, grinders and saws for the workshop and the home."),
  },
  trust: [
    { title: L("تفاصيل كل أداة", "Details for every tool"), line: L("صور ومواصفات في صفحة كل منتج.", "Photos and details on every product page.") },
    { title: L("أقسام مرتبة", "Clear categories"), line: L("عدد يدوية وكهربائية وأدوات قياس وتخزين.", "Hand and power tools, measuring and storage.") },
    { title: L("اسألنا قبل الطلب", "Ask before you order"), line: L("تواصل معنا لأي سؤال عن أداة.", "Contact us with any question about a tool.") },
  ],
  newsletter: {
    title: L("جديد العدد", "New tools"),
    line: L("رسالة عن العدد والأدوات الجديدة في المتجر.", "A letter about the new tools in the shop."),
  },
  footer: { line: L("مسمار: عدد كهربائية ويدوية وأدوات قياس وتخزين.", "Mesmar: power and hand tools, measuring and storage.") },
  about: {
    line: L("متجر عدد وأدوات للورشة والبيت.", "A tools shop for the workshop and the home."),
    alt: L("مثقاب لاسلكي على قطع من الخشب", "A cordless drill on plywood offcuts"),
    title: L("عدد وأدوات لكل عمل", "Tools for every job"),
    text: L(
      "في مسمار نبيع العدد الكهربائية واليدوية وأدوات القياس والكهرباء وصناديق العدة.\nولكل أداة صفحة بصورها وتفاصيلها.",
      "At Mesmar we sell power and hand tools, measuring and electrical tools and tool boxes.\nEvery tool has a page with its photos and details.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي أداة أو عن طلب كمية كبيرة.", "Ask us about any tool or a large order."),
  },
  faq: {
    line: L("الطلبات والمنتجات.", "Orders and products."),
    items: [
      { question: L("أين أجد تفاصيل الأداة؟", "Where do I find a tool's details?"), answer: L("صور كل أداة وتفاصيلها في صفحتها.", "Each tool's photos and details are on its page.") },
      { question: L("هل يمكنني طلب كمية كبيرة؟", "Can I order a large quantity?"), answer: L("نعم، تواصل معنا لمعرفة الكميات المتاحة.", "Yes, contact us to check the quantities available.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide") }, story: scene("story"), banner: scene("banner"), about: scene("hero-tall") },
};

const catalogue = demoStore({
  name: L("مسمار", "Mesmar"),
  description: L("عدد كهربائية ويدوية وأدوات قياس وتخزين.", "Power and hand tools, measuring and storage."),
  categories: [
    ["power-tools", "عدد كهربائية", "Power tools", scene("tile-1")],
    ["hand-tools", "عدد يدوية", "Hand tools", scene("tile-2")],
    ["measuring-electrical", "قياس وكهرباء", "Measuring and electrical", scene("tile-3")],
    ["storage-safety", "تخزين ووقاية", "Storage and safety", scene("tile-4")],
  ],
  // Newest first. Best sellers (`sold90`): the drill, the screwdrivers, the tool box and the hammer (the main grid);
  // then the grinder, the wrench, the safety set and the drill bits (the library grid). The 3rd category, the home's
  // rail, holds none of those eight; the showcase shows the 1st category, priciest first.
  products: [
    ["cordless-drill", "power-tools", "مثقاب لاسلكي", "Cordless drill", P("cordless-drill"), 3450, { sold90: 640, isFeatured: true }],
    ["screwdriver-set", "hand-tools", "طقم مفكات ٦ قطع", "Screwdriver set, 6 pieces", P("screwdriver-set"), 380, { sold90: 560 }],
    ["tool-box", "storage-safety", "صندوق عدة", "Tool box", P("tool-box"), 650, { sold90: 480 }],
    ["claw-hammer", "hand-tools", "مطرقة بمخلب", "Claw hammer", P("claw-hammer"), 260, { sold90: 400 }],
    ["angle-grinder", "power-tools", "جلّاخة زاوية", "Angle grinder", P("angle-grinder"), 2150, { sold90: 330 }],
    ["adjustable-wrench", "hand-tools", "مفتاح إنجليزي", "Adjustable wrench", P("adjustable-wrench"), 290, { sold90: 280 }],
    ["safety-glasses-gloves", "storage-safety", "نظارة وقاية وقفازات عمل", "Safety glasses and work gloves", P("safety-glasses-gloves"), 240, { sold90: 220 }],
    ["drill-bits-case", "storage-safety", "طقم رؤوس مثقاب في علبة", "Drill bit set in a case", P("drill-bits-case"), 420, { sold90: 170 }],
    ["led-work-light", "measuring-electrical", "كشاف عمل LED", "LED work light", P("led-work-light"), 720, { sold90: 120 }],
    ["jigsaw", "power-tools", "منشار منحنيات كهربائي", "Electric jigsaw", P("jigsaw"), 2650, { sold90: 90 }],
    ["spirit-level", "measuring-electrical", "ميزان ماء", "Spirit level", P("spirit-level"), 340, { sold90: 70 }],
    ["cable-reel", "measuring-electrical", "بكرة كهرباء بسلك", "Extension cable reel", P("cable-reel"), 950, { sold90: 60 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
