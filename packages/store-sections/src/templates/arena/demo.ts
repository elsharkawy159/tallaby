/**
 * Arena's demo store and its own content (`arena` with no niche pack): Level
 * Up, a gaming gear shop, the tree look's catalogue (Pexels, each checked by
 * eye 2026-10-20: keyboards, mice, headsets, controllers and gaming desks, no
 * people, no visible brand logos). One change: the sold-out power bank's
 * 90-day count is 40 (was 140), so the home's best-sellers grid opens with
 * four pieces a shopper can add to the cart; it still shows "Sold out" in
 * its category.
 *
 * Hero: the desk 30469973; setup band: the streaming desk 8774458 (the tree
 * look's video poster); story and about: 7862505. The tree look's brand
 * cards and figures (a warranty, delivery times, players served) are gone: a
 * template states no facts the seller has not.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  rgbKeyboard: pexels(34877295, 900),
  switches: pexels(9020272, 900),
  mouseDesk: pexels(5861328, 900),
  mouseTop: pexels(5861324, 900),
  headset: pexels(9742608, 900),
  pcDesk: pexels(30469973),
  heroDesk: pexels(30469973, 1600),
  editDesk: pexels(8774458),
  neonController: pexels(7773745, 900),
  glowControllers: pexels(34592708, 900),
  arenaDesk: pexels(7862505),
  powerBank: pexels(3921704, 900),
  cable: pexels(3921713, 900),
};

/** Arena's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("لوحات مفاتيح وماوس وسماعات", "Keyboards, mice and headsets"),
    L("المواصفات في صفحة كل منتج", "Specs on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("نراك في المباراة القادمة", "See you next match") },
  hero: {
    alt: L("مكتب ألعاب بإضاءة برتقالية", "A gaming desk in orange light"),
    eyebrow: L("أدوات الألعاب", "Gaming gear"),
    title: L("العب بمستوى أعلى", "Play at a higher level"),
    line: L("لوحات مفاتيح وماوس وسماعات وأذرع تحكم لكل منصة.", "Keyboards, mice, headsets and controllers for every platform."),
    cta: L("تسوّق الأدوات", "Shop the gear"),
  },
  categories: { title: L("اختر أدواتك", "Choose your gear") },
  products: {
    primary: {
      eyebrow: L("الأكثر طلبًا", "Most ordered"),
      title: L("اختيارات اللاعبين", "Players’ picks"),
      line: L("الأدوات الأكثر طلبًا في المتجر.", "The most ordered gear in the shop."),
    },
  },
  banner: {
    alt: L("مكتب بث عليه شاشة ولوحة مفاتيح وميكروفون", "A streaming desk with a monitor, keyboard and microphone"),
    eyebrow: L("تجهيزات كاملة", "Full setups"),
    title: L("جهّز مكتبك كله", "Set up your whole desk"),
    line: L("تجهيزات كاملة للبث والكونسول، والقطع كلها مذكورة في صفحة كل تجهيزة.", "Full streaming and console setups; each setup's page lists every piece."),
    cta: L("تسوّق التجهيزات", "Shop setups"),
  },
  trust: [
    { title: L("مواصفات واضحة", "Clear specs"), line: L("التوافق والمنافذ في صفحة كل منتج", "Compatibility and ports on every product page") },
    { title: L("لكل منصة", "For every platform"), line: L("كمبيوتر وكونسول وهاتف", "PC, console and phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
  ],
  promises: { title: L("تسوّق براحة", "Shop with ease") },
  newsletter: {
    title: L("ماذا تلعب؟", "What do you play?"),
    line: L("اختر اهتمامك لتصلك أخبار الأدوات الجديدة التي تناسبه.", "Pick your interest and hear about new gear for it."),
    interests: [L("كمبيوتر", "PC"), L("كونسول", "Console"), L("الهاتف", "Mobile"), L("البث", "Streaming")],
  },
  about: {
    line: L("أدوات ألعاب الفيديو للكمبيوتر والكونسول.", "Gaming gear for PC and console."),
    alt: L("شاشة وسماعة ألعاب على مكتب", "A monitor and gaming headset on a desk"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("أدوات مختارة للاعبين", "Gear chosen for players"),
    text: L(
      "لوحات مفاتيح وماوس وسماعات بمواصفات واضحة لكل منتج.\nتواصل معنا لأي سؤال عن المواصفات أو التوافق.",
      "Keyboards, mice and headsets with clear specs for every product.\nContact us with any question about specs or compatibility.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن أي قطعة أو عن توافقها مع جهازك.", "Ask about any piece or whether it works with your setup."),
  },
  faq: {
    line: L("المواصفات والتوافق والطلب.", "Specs, compatibility and ordering."),
    items: [
      {
        question: L("كيف أعرف أن المنتج يناسب جهازي؟", "How do I know a product fits my setup?"),
        answer: L("تجد المواصفات والتوافق في صفحة كل منتج، ويمكنك التواصل معنا لأي سؤال.", "Specs and compatibility are on every product page, and you can contact us with any question."),
      },
      { question: L("ماذا تشمل التجهيزة الكاملة؟", "What does a full setup include?"), answer: L("قطع كل تجهيزة مذكورة في صفحتها.", "Each setup's page lists every piece in it.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.heroDesk, tall: PHOTOS.heroDesk }, banner: PHOTOS.editDesk, story: PHOTOS.arenaDesk },
};

export const DEMO = demoStore({
  name: L("ليفل أب", "Level Up"),
  description: L("أدوات ألعاب الفيديو للاعبين.", "Gaming gear for players."),
  categories: [
    // Full setups first, so the category carousel (the 1st category) shows a full row.
    ["setups", "تجهيزات كاملة", "Full setups", PHOTOS.pcDesk],
    ["keyboards", "لوحات مفاتيح", "Keyboards", PHOTOS.rgbKeyboard],
    ["mice", "ماوسات", "Mice", PHOTOS.mouseTop],
    ["audio", "سماعات", "Headsets", PHOTOS.headset],
    ["power", "شواحن وبطاريات", "Power", PHOTOS.cable],
    ["controllers", "أذرع تحكم", "Controllers", PHOTOS.glowControllers],
    ["switches", "مفاتيح ميكانيكية", "Switches", PHOTOS.switches],
    ["cables", "كابلات", "Cables", PHOTOS.cable],
  ],
  products: [
    ["mechanical-rgb-keyboard", "keyboards", "لوحة مفاتيح ميكانيكية RGB", "Mechanical RGB Keyboard", PHOTOS.rgbKeyboard, 3450, { isFeatured: true, rating: 4.8, sold90: 212 }],
    ["switch-tester-kit", "switches", "طقم تجربة مفاتيح ميكانيكية", "Switch Tester Kit", PHOTOS.switches, 690, { sold90: 73 }],
    ["ultralight-wireless-mouse", "mice", "ماوس لاسلكي خفيف", "Ultralight Wireless Mouse", PHOTOS.mouseDesk, 1890, { isFeatured: true, rating: 4.7, sold90: 164 }],
    ["pro-gaming-headset", "audio", "سماعة ألعاب احترافية", "Pro Gaming Headset", PHOTOS.headset, 2650, { isFeatured: true, sold90: 98 }],
    ["streamer-desk-bundle", "setups", "باقة مكتب البث", "Streamer Desk Bundle", PHOTOS.editDesk, 9900, { compareAtPrice: 11400, isFeatured: true, sold90: 22 }],
    ["console-corner-kit", "setups", "باقة ركن الكونسول", "Console Corner Kit", PHOTOS.neonController, 4200, { sold90: 17 }],
    ["gaming-desk-setup", "setups", "تجهيزة مكتب ألعاب", "Gaming Desk Setup", PHOTOS.pcDesk, 12500, { sold90: 12 }],
    ["monitor-headset-setup", "setups", "تجهيزة شاشة وسماعة", "Monitor & Headset Setup", PHOTOS.arenaDesk, 8400, { sold90: 9 }],
    ["glow-controller", "controllers", "ذراع تحكم بإضاءة", "Glow Controller", PHOTOS.glowControllers, 1590, { compareAtPrice: 1790, sold90: 40 }],
    ["fast-power-bank", "power", "شاحن متنقل سريع", "Fast Power Bank", PHOTOS.powerBank, 890, { inStock: false, rating: 4.6, sold90: 40 }],
    ["braided-usb-c-cable", "cables", "كابل USB-C مضفّر", "Braided USB-C Cable", PHOTOS.cable, 190, { sold90: 210 }],
  ],
});
