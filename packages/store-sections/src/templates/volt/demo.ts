/**
 * Volt's demo store and its own content (`volt` with no niche pack): Shahn,
 * a phone gear shop, the tree look's catalogue unchanged (Pexels, each checked
 * by eye 2026-10-20: chargers, cables, power banks, earbuds and watches on
 * plain backgrounds, no people, no visible brand logos).
 *
 * The hero's bento shows the first featured product's own tile (the wide
 * power bank, as the tree look's hero did) beside the open earbuds (3921830)
 * as its tall photo. Banner: 27355743 (a watch on a desk, in the tree
 * look's photo set and drawn by none of its sections); story and about: the
 * charger (3921632), as before. The tree look's buyer messages are gone: a
 * template carries no invented quotes.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: about the products, no warranty, delivery or
 * spec claims beyond the products' own pages. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  powerBank: pexels(3921704, 900),
  powerBankSilver: pexels(4072683, 900),
  powerBankWide: pexels(4072683, 1600),
  powerBankSmall: pexels(3921705, 900),
  cable: pexels(3921713, 900),
  charger: pexels(3921632, 900),
  buds: pexels(3921817, 900),
  budsCase: pexels(9130517, 900),
  budsOpen: pexels(3921830, 900),
  budsOpenTall: pexels(3921830, 1200),
  headphones: pexels(7772548, 900),
  watch: pexels(13007642, 900),
  watchDesk: pexels(27355743, 1600),
  carMount: pexels(7738878, 900),
};

/** Volt's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("شواحن وكابلات وسماعات", "Chargers, cables and audio"),
    L("المواصفات في صفحة كل منتج", "Specs on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("شواحن متنقلة وكابلات وسماعات وساعات ذكية.", "Power banks, cables, earbuds and smartwatches.") },
  hero: {
    alt: L("سماعتا أذن لاسلكيتان بجوار علبتهما المفتوحة", "Wireless earbuds beside their open case"),
    eyebrow: L("إكسسوارات الموبايل", "Phone accessories"),
    title: L("شحن وصوت لهاتفك", "Power and sound for your phone"),
    line: L("شواحن وكابلات وسماعات، والمواصفات في صفحة كل منتج.", "Chargers, cables and earbuds, with the specs on every product page."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: { title: L("عمّ تبحث؟", "What are you looking for?") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الشواحن والسماعات الأكثر طلبًا في المتجر.", "The chargers and earbuds people order most.") } },
  banner: {
    alt: L("ساعة ذكية على مكتب", "A smartwatch on a desk"),
    eyebrow: L("ساعات ذكية", "Smartwatches"),
    title: L("ساعة ذكية لكل يوم", "A smartwatch for every day"),
    line: L("ساعات ذكية وسماعات تكمل هاتفك.", "Smartwatches and earbuds to go with your phone."),
    cta: L("تسوّق الساعات", "Shop watches"),
  },
  features: {
    eyebrow: L("الأقسام", "What we sell"),
    title: L("اختر ما يناسب هاتفك", "Pick what suits your phone"),
    line: L("لكل منتج استخدامه.", "Each product has its own use."),
    items: [
      { title: L("شواحن متنقلة", "Power banks"), line: L("شحن هاتفك وأنت خارج البيت.", "Charge your phone when you are out.") },
      { title: L("كابلات وشواحن", "Cables and chargers"), line: L("نوع المنفذ مكتوب في صفحة كل منتج.", "Each product's page lists its port.") },
      { title: L("سماعات", "Earbuds and headphones"), line: L("سماعات أذن ورأس للمكالمات والموسيقى.", "Earbuds and headphones for calls and music.") },
      { title: L("إكسسوارات السيارة", "Car accessories"), line: L("حامل يثبت الهاتف أمامك.", "A mount that holds your phone in view.") },
    ],
  },
  trust: [
    { title: L("مواصفات واضحة", "Clear specs"), line: L("القدرة والمنفذ في صفحة كل منتج", "Output and port on every product page") },
    { title: L("تشكيلة متنوعة", "A full range"), line: L("شواحن وكابلات وسماعات وساعات", "Chargers, cables, audio and watches") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  promises: { title: L("تسوّق براحة", "Shop with ease") },
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new arrivals first"),
    line: L("نراسلك عند وصول شاحن أو سماعة جديدة.", "We write when a new charger or pair of earbuds arrives."),
  },
  about: {
    line: L("متجر إكسسوارات للهواتف: شواحن وكابلات وسماعات.", "A phone accessories shop: chargers, cables and audio."),
    alt: L("شاحن وكابل على سطح رخامي", "A charger and cable on marble"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("مواصفات واضحة لكل شاحن", "Clear specs for every charger"),
    text: L(
      "نعرض قدرة الشحن ونوع المنفذ والتوافق لكل شاحن متنقل وكابل وشاحن.\nوإذا لم تكن متأكدًا من المنتج المناسب لهاتفك، تواصل معنا.",
      "We list the output, port and compatibility of every power bank, cable and charger.\nIf you are not sure which one fits your phone, contact us.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن الكابل أو الشاحن المناسب لهاتفك.", "Ask us which cable or charger fits your phone."),
  },
  faq: {
    line: L("التوافق والطلبات والاستبدال.", "Compatibility, orders and exchanges."),
    items: [
      {
        question: L("كيف أعرف أن الشاحن يناسب هاتفي؟", "How do I know a charger fits my phone?"),
        answer: L(
          "نوع المنفذ والأجهزة المتوافقة مكتوبة في صفحة كل منتج. وإذا لم تكن متأكدًا، تواصل معنا.",
          "The port type and compatible devices are on every product page. If you are unsure, contact us.",
        ),
      },
      { question: L("أين أجد قدرة الشاحن المتنقل؟", "Where do I find a power bank's capacity?"), answer: L("السعة والقدرة مذكورة في صفحة كل منتج.", "Each product's page lists its capacity and output.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.budsOpenTall, tall: PHOTOS.budsOpenTall }, banner: PHOTOS.watchDesk, story: PHOTOS.charger },
};

export const DEMO = demoStore({
  name: L("شحن", "Shahn"),
  description: L("شواحن وكابلات وسماعات بمواصفات واضحة.", "Chargers, cables and audio with clear specs."),
  categories: [
    ["power", "شواحن متنقلة", "Power banks", PHOTOS.powerBank],
    ["audio", "سماعات", "Earbuds & audio", PHOTOS.buds],
    ["wearables", "ساعات ذكية", "Smartwatches", PHOTOS.watch],
    ["cables", "كابلات وشواحن", "Cables & chargers", PHOTOS.cable],
    ["car", "إكسسوارات السيارة", "Car accessories", PHOTOS.carMount],
    ["headphones", "سماعات رأس", "Headphones", PHOTOS.headphones],
    ["chargers", "شواحن", "Chargers", PHOTOS.charger],
    ["bundles", "باقات", "Bundles", PHOTOS.powerBankSilver],
  ],
  products: [
    // The first featured product fills the word hero: a wide landscape photo (template-rules, owner 2026-10-27).
    ["magsnap-10k", "power", "شاحن متنقل MagSnap 10K", "MagSnap 10K Power Bank", PHOTOS.powerBankWide, 1290, { compareAtPrice: 1490, isFeatured: true, rating: 4.8, sold90: 412 }],
    ["slim-20k", "power", "شاحن متنقل نحيف 20K", "Slim 20K Power Bank", PHOTOS.powerBank, 990, { rating: 4.7, sold90: 263 }],
    ["mini-power-stick", "power", "شاحن متنقل صغير", "Mini Power Stick", PHOTOS.powerBankSmall, 390, { sold90: 150 }],
    ["pulse-buds-pro", "audio", "سماعة Pulse Buds Pro", "Pulse Buds Pro", PHOTOS.budsOpen, 1590, { compareAtPrice: 1890, rating: 4.6, sold90: 198 }],
    ["air-buds-4", "audio", "سماعة Air Buds 4", "Air Buds 4", PHOTOS.buds, 1190, { sold90: 121 }],
    ["night-buds", "audio", "سماعة Night Buds", "Night Buds", PHOTOS.budsCase, 790, { compareAtPrice: 890, sold90: 88 }],
    ["studio-headphones", "headphones", "سماعة رأس للاستوديو", "Studio Headphones", PHOTOS.headphones, 890, { sold90: 64 }],
    ["ultra-3-watch", "wearables", "ساعة Ultra 3 الذكية", "Ultra 3 Smartwatch", PHOTOS.watch, 1450, { isFeatured: true, rating: 4.4, sold90: 92 }],
    ["usb-c-braided-cable", "cables", "كابل USB-C مضفّر", "Braided USB-C Cable", PHOTOS.cable, 190, { rating: 4.6, sold90: 330 }],
    ["fast-wall-charger", "chargers", "شاحن جداري سريع", "Fast Wall Charger", PHOTOS.charger, 350, { sold90: 120 }],
    // Sold out, so it sits below the first four best sellers (the tree look had 330; the main grid's four must all be buyable).
    ["car-mount-360", "car", "حامل هاتف للسيارة 360°", "360° Car Mount", PHOTOS.carMount, 350, { inStock: false, rating: 4.5, sold90: 33 }],
    ["travel-power-bundle", "bundles", "باقة السفر: شاحن متنقل وكابل", "Travel Bundle: Power Bank & Cable", PHOTOS.powerBankSilver, 1390, { compareAtPrice: 1580, sold90: 47 }],
  ],
});
