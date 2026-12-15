/**
 * Saa's demo store and its own content (`saa` with no niche pack; the
 * wearables niche has none yet): Saa Smart, the tree look's catalogue
 * unchanged (Pexels, each checked by eye 2026-10-21: smartwatches resting on
 * desks and plain backgrounds, a set of straps, earbuds in their case and a
 * power bank; no wrists, hands, people or logos).
 *
 * Hero (the bento's tall photo): 7947630, the black smartwatch on a wooden
 * desk, as the tree look's hero. Story and about: 16247533, the smartwatch
 * with a leather strap on a laptop, as the tree look's about page. The tree
 * look's WhatsApp messages from buyers are gone: a template carries no
 * invented quotes. Its claims a store may not share (one week on a charge, a
 * Bluetooth line on every model, instalment plans) are gone too.
 *
 * The theme's Arabic name is the word for one watch («ساعة»), and no
 * section setting may hold a theme's name (`testLiquidTemplate`), so the
 * bound copy says «ساعات» or «موديل» instead.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's would. Copy
 * follows the template-copywriter skill. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  ultra: pexels(11700618, 900),
  watchX: pexels(30707908, 900),
  active: pexels(18662969, 900),
  pinkWatch: pexels(31406910, 900),
  sportWatch: pexels(7947642, 900),
  deskWatch: pexels(7947630),
  straps: pexels(32768001, 900),
  leatherWatch: pexels(16247533),
  airBuds: pexels(17810093, 900),
  miniBuds: pexels(16240420, 900),
  powerBank: pexels(3921705, 900),
};

/** Saa's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("ساعات ذكية وأساور وسماعات", "Smartwatches, straps and earbuds"),
    L("المواصفات في صفحة كل موديل", "Specs on every model's page"),
    L("مقاس السوار في صفحة المنتج", "Strap sizes on the product page"),
  ],
  footer: { line: L("ساعات ذكية وأساور وسماعات وإكسسوارات.", "Smartwatches, straps, earbuds and accessories.") },
  hero: {
    alt: L("موديل أسود من الساعات الذكية على مكتب خشبي", "A black smartwatch on a wooden desk"),
    eyebrow: L("وصل حديثًا", "New arrivals"),
    title: L("ساعات ذكية وأساور", "Smartwatches and straps"),
    line: L("ساعات ذكية وأساور وسماعات، ومواصفات كل موديل في صفحته.", "Smartwatches, straps and earbuds, with every model's specs on its page."),
    cta: L("تسوّق الساعات", "Shop watches"),
    note: L("صور ومواصفات لكل موديل", "Photos and specs for every model"),
    badges: [L("مواصفات واضحة", "Clear specs")],
  },
  categories: { title: L("تصفّح", "Browse") },
  products: { primary: { title: L("الأكثر طلبًا", "Most popular"), line: L("الساعات والأساور الأكثر طلبًا في المتجر.", "The watches and straps people order most.") } },
  trust: [
    { title: L("صور ومواصفات لكل موديل", "Photos and specs for every model"), line: L("كل ما تحتاج معرفته في صفحة المنتج", "All you need on the product page") },
    { title: L("مقاسات أساور واضحة", "Clear strap sizes"), line: L("مقاس كل سوار مكتوب في صفحته", "Every strap's size is on its page") },
    { title: L("تشكيلة لكل الاستخدامات", "A range for every use"), line: L("للرياضة والعمل وكل يوم", "For sport, work and every day") },
    { title: L("تواصل معنا لأي سؤال", "Contact us with any question"), line: L("نساعدك في اختيار الموديل", "We help you pick a model") },
  ],
  promises: { title: L("لماذا تتسوق منا؟", "Why shop with us?") },
  story: {
    alt: L("موديل بسوار جلد من الساعات الذكية على حاسوب محمول", "A smartwatch with a leather strap on a laptop"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("ساعات ذكية لكل استخدام", "Smartwatches for every use"),
    text: L("نختار ساعات ذكية وأساور وسماعات، ونعرض مواصفات كل موديل بوضوح.", "We choose smartwatches, straps and earbuds, and show every model's specs clearly."),
    cta: L("اعرف أكثر", "Learn more"),
  },
  newsletter: {
    title: L("اعرف الموديلات الجديدة أولًا", "Hear about new models first"),
    line: L("ساعات وأساور جديدة وأخبار المتجر في بريدك.", "New watches, straps and store news in your inbox."),
  },
  about: {
    line: L("ساعات ذكية وأساور وسماعات وإكسسوارات.", "Smartwatches, straps, earbuds and accessories."),
    alt: L("موديل بسوار جلد من الساعات الذكية على حاسوب محمول", "A smartwatch with a leather strap on a laptop"),
    title: L("ساعات ذكية لكل استخدام", "Smartwatches for every use"),
    text: L(
      "نختار ساعات ذكية وأساور وسماعات، ونعرض مواصفات كل موديل بوضوح.\nولأي سؤال عن موديل أو مقاس سوار، تواصل معنا.",
      "We choose smartwatches, straps and earbuds, and show every model's specs clearly.\nFor any question about a model or strap size, contact us.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن موديل أو مقاس سوار.", "Ask about a model or a strap size."),
  },
  faq: {
    line: L("الموديلات والأساور والطلبات.", "Models, straps and orders."),
    items: [
      { question: L("هل يعمل الموديل مع أي هاتف؟", "Does a model work with any phone?"), answer: L("تظهر الأنظمة المتوافقة مع كل موديل في صفحة المنتج.", "Each model's compatible systems are shown on its product page.") },
      { question: L("كيف أعرف مقاس السوار؟", "How do I know a strap's size?"), answer: L("مقاس كل سوار مكتوب في صفحة المنتج. وإذا لم تكن متأكدًا، تواصل معنا.", "Every strap's size is on its product page. If you are unsure, contact us.") },
      { question: L("ما طرق الدفع المتاحة؟", "Which payment methods can I use?"), answer: L("تظهر طرق الدفع المتاحة عند إتمام الطلب.", "Available payment methods are shown at checkout.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: PHOTOS.deskWatch, tall: PHOTOS.deskWatch }, story: PHOTOS.leatherWatch },
};

export const DEMO = demoStore({
  name: L("ساعة سمارت", "Saa Smart"),
  description: L("ساعات ذكية وأساور وسماعات وإكسسوارات.", "Smartwatches, straps, earbuds and accessories."),
  categories: [
    ["watches", "ساعات", "Watches", PHOTOS.ultra],
    ["straps", "أساور", "Straps", PHOTOS.straps],
    ["audio", "سماعات", "Audio", PHOTOS.airBuds],
    ["power", "شحن", "Charging", PHOTOS.powerBank],
    ["sport", "ساعات رياضة", "Sport watches", PHOTOS.sportWatch],
    ["women", "للنساء", "For women", PHOTOS.pinkWatch],
    ["classic", "تصميم كلاسيكي", "Classic design", PHOTOS.leatherWatch],
    ["work", "للعمل والمكتب", "Work & office", PHOTOS.deskWatch],
  ],
  products: [
    ["ultra-3-smartwatch", "watches", "ساعة Ultra 3", "Ultra 3 Smartwatch", PHOTOS.ultra, 1450, { isFeatured: true, rating: 4.7, sold90: 180 }],
    ["watch-x-series", "watches", "ساعة X Series", "Watch X Series", PHOTOS.watchX, 1080, { rating: 4.6, sold90: 96 }],
    ["active-fit-watch", "sport", "ساعة Active Fit", "Active Fit Watch", PHOTOS.active, 890, { compareAtPrice: 990, sold90: 120 }],
    ["watch-se-rose", "women", "ساعة SE وردية", "Watch SE Rose", PHOTOS.pinkWatch, 1250, { sold90: 70 }],
    ["sport-watch-2", "sport", "ساعة Sport 2", "Sport Watch 2", PHOTOS.sportWatch, 990, { sold90: 64 }],
    ["strap-set", "straps", "طقم أساور جلد وستانلس ستيل", "Leather and Steel Strap Set", PHOTOS.straps, 450, { compareAtPrice: 520, sold90: 140 }],
    ["air-buds-4", "audio", "سماعة Air Buds 4", "Air Buds 4", PHOTOS.airBuds, 1390, { sold90: 44 }],
    ["mini-buds", "audio", "سماعة Mini Buds", "Mini Buds", PHOTOS.miniBuds, 790, { inStock: false, sold90: 30 }],
    ["slim-20k-power-bank", "power", "شاحن متنقل Slim 20K", "Slim 20K Power Bank", PHOTOS.powerBank, 1080, { compareAtPrice: 1250, sold90: 60 }],
    ["leather-strap-smartwatch", "classic", "ساعة ذكية بسوار جلد", "Smartwatch with Leather Strap", PHOTOS.leatherWatch, 1650, { sold90: 38 }],
    ["office-smartwatch", "work", "ساعة ذكية للمكتب", "Office Smartwatch", PHOTOS.deskWatch, 1190, { sold90: 46 }],
  ],
});
