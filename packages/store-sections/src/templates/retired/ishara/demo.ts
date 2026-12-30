/**
 * Ishara's demo store and its own content (`ishara`, an alternate template of
 * the `mobiles` niche: smartphones, tablets, smartwatches and a few phone
 * accessories; no niche pack).
 *
 * Photos: NOT generated yet. Every photo points at its planned path in
 * `library-media/editions/mobiles-ishara/` (`editionPhoto`); the prompts are in
 * `.editions-inbox/16-alternates/mobiles-ishara/PROMPTS.md` (one prompt per
 * file below), in the theme's palette (titanium violet, lilac grey, white).
 * Packshots are devices standing upright at 3:4 on pure white, the product
 * stage. When they arrive: check each by eye (no people, hands or body parts,
 * no logo, brand mark, lettering or lit screen content, no lookalike of a known
 * brand's phone), upload without overwrite, and write the date here. Not shared
 * with TechHub, the niche's primary.
 * Slots: the hero is `scene-hero-tall` (one phone standing on a stone block);
 * the categories' photos are `scene-tile-1..4` in category order; the story is
 * `scene-story` (a phone with a cable and earbuds case); the banner is
 * `scene-banner` (a tablet and a smartwatch on a desk, wide); the About page is
 * `scene-hero-wide` (phones in a row on a shelf).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the devices, true for any phone shop,
 * simple MSA, «هاتف» never «موبايل» or «جوال». It promises no warranty, no
 * "original", "sealed" or "official agent", no delivery, ratings or counts.
 *
 * The spec sheet's rows (`SPECS`) are facts about the three demo phones it
 * compares, never about a store's own products: each `phone` block matches its
 * demo phone by the phone's full demo name, which no store's product holds, so
 * on a real store the rows stay hidden until the seller types their own.
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { Localized } from "../../../core/types";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "mobiles-ishara";
/**
 * Photos made again after the check by eye (2026-12-17): the first phones,
 * square watch and scenes read as Apple devices (a corner camera block, a
 * crown, an AirPods case); the second round fixed most, but some read as
 * other brands (a raised camera bar) or came out warped. Uploads never
 * overwrite, so these point at the later file.
 */
const REMADE: Readonly<Record<string, string>> = {
  "sage-phone": "sage-phone-2",
  "silver-phone": "silver-phone-2",
  "triple-camera-phone": "triple-camera-phone-2",
  "square-watch": "square-watch-2",
  "tablet-stylus": "tablet-stylus-2",
  "large-screen-phone": "large-screen-phone-2",
  "wireless-earbuds": "wireless-earbuds-2",
  "silicone-case": "silicone-case-2",
  "graphite-phone": "graphite-phone-3",
  "compact-phone": "compact-phone-3",
  "tablet-keyboard": "tablet-keyboard-3",
  "scene-tile-3": "scene-tile-3-2",
  "scene-tile-4": "scene-tile-4-2",
  "scene-hero-tall": "scene-hero-tall-3",
  "scene-hero-wide": "scene-hero-wide-3",
  "scene-tile-1": "scene-tile-1-3",
  "scene-story": "scene-story-3",
  "scene-banner": "scene-banner-3",
};
const file = (name: string) => REMADE[name] ?? name;
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

type Device = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four (two phones, a tablet, a
 * watch), the library grid the next four; the sheet compares the 4th to 6th
 * phones (`COMPARED`); the accessories come last, so the category row (the 4th
 * category) repeats none of the two grids.
 */
const devices: Device[] = [
  ["graphite-phone", "phones", "هاتف ذكي بلون الجرافيت 256 GB", "Graphite smartphone, 256 GB", 18900, "هاتف ذكي بلون رمادي داكن وسعة تخزين 256 GB.", "A dark grey smartphone with 256 GB of storage."],
  ["tablet-11", "tablets", "جهاز لوحي بشاشة 11 بوصة", "Tablet with an 11 inch screen", 14500, "جهاز لوحي بشاشة 11 بوصة وإطار رفيع.", "A tablet with an 11 inch screen and a slim bezel."],
  ["round-watch", "watches", "ساعة ذكية بقرص دائري", "Smartwatch with a round face", 5200, "ساعة ذكية بقرص دائري وسوار من السيليكون.", "A smartwatch with a round face and a silicone strap."],
  ["sage-phone", "phones", "هاتف ذكي باللون الأخضر 128 GB", "Sage green smartphone, 128 GB", 12400, "هاتف ذكي بلون أخضر هادئ وسعة تخزين 128 GB.", "A soft green smartphone with 128 GB of storage."],
  ["tablet-mini", "tablets", "جهاز لوحي صغير بشاشة 8.3 بوصة", "Compact tablet, 8.3 inch screen", 9800, "جهاز لوحي صغير بشاشة 8.3 بوصة.", "A compact tablet with an 8.3 inch screen."],
  ["square-watch", "watches", "ساعة ذكية بقرص مربع", "Smartwatch with a square face", 4600, "ساعة ذكية بقرص مربع وسوار من القماش.", "A smartwatch with a square face and a fabric strap."],
  ["silver-phone", "phones", "هاتف ذكي بلون فضي 512 GB", "Silver smartphone, 512 GB", 24900, "هاتف ذكي بلون فضي وسعة تخزين 512 GB.", "A silver smartphone with 512 GB of storage."],
  ["tablet-keyboard", "tablets", "جهاز لوحي مع غطاء بلوحة مفاتيح", "Tablet with a keyboard cover", 17200, "جهاز لوحي مع غطاء يضم لوحة مفاتيح.", "A tablet with a cover that holds a keyboard."],
  ["compact-phone", "phones", "هاتف ذكي صغير بلون أزرق ثلجي", "Compact smartphone in ice blue", 10900, "هاتف ذكي صغير الحجم بلون أزرق فاتح.", "A small smartphone in a light blue finish."],
  ["triple-camera-phone", "phones", "هاتف ذكي بثلاث كاميرات بلون بنفسجي", "Triple-camera smartphone in violet", 16800, "هاتف ذكي بثلاث كاميرات خلفية بلون بنفسجي.", "A violet smartphone with three rear cameras."],
  ["large-screen-phone", "phones", "هاتف ذكي بشاشة كبيرة بلون أسود", "Large-screen smartphone in black", 21500, "هاتف ذكي بشاشة كبيرة بلون أسود.", "A black smartphone with a large screen."],
  ["sport-watch", "watches", "ساعة ذكية رياضية", "Sport smartwatch", 3900, "ساعة ذكية رياضية بسوار مثقّب.", "A sport smartwatch with a perforated strap."],
  ["tablet-stylus", "tablets", "جهاز لوحي مع قلم للرسم", "Tablet with a drawing stylus", 15900, "جهاز لوحي مع قلم للكتابة والرسم.", "A tablet with a stylus for writing and drawing."],
  ["metal-watch", "watches", "ساعة ذكية بسوار معدني", "Smartwatch with a metal band", 6400, "ساعة ذكية بقرص دائري وسوار معدني.", "A smartwatch with a round face and a metal band."],
  ["silicone-case", "accessories", "جراب هاتف من السيليكون", "Silicone phone case", 450, "جراب هاتف من السيليكون بلون بنفسجي فاتح.", "A silicone phone case in light violet."],
  ["usb-c-charger", "accessories", "شاحن جداري USB-C", "USB-C wall charger", 690, "شاحن جداري بمنفذ USB-C.", "A wall charger with a USB-C port."],
  ["wireless-earbuds", "accessories", "سماعات أذن لاسلكية", "Wireless earbuds", 2300, "سماعات أذن لاسلكية في علبة شحن.", "Wireless earbuds in a charging case."],
];

/** The spec sheet's rows, in order. */
export const SPEC_ROW_NAMES: readonly Localized[] = [
  L("الشاشة", "Screen"),
  L("سعة التخزين", "Storage"),
  L("الذاكرة العشوائية", "RAM"),
  L("البطارية", "Battery"),
  L("الكاميرا الرئيسية", "Main camera"),
];

const nameOf = (slug: string): Localized => {
  const row = devices.find(([s]) => s === slug)!;
  return L(row[2], row[3]);
};

/** The three demo phones the sheet compares (the 4th to 6th newest phones) and their facts, one per row. */
export const COMPARED: readonly { slug: string; match: Localized; values: readonly Localized[] }[] = [
  {
    slug: "compact-phone",
    match: nameOf("compact-phone"),
    values: [L("6.1 بوصة", "6.1 inch"), L("128 GB", "128 GB"), L("8 GB", "8 GB"), L("4000 mAh", "4000 mAh"), L("50 ميجابكسل", "50 MP")],
  },
  {
    slug: "triple-camera-phone",
    match: nameOf("triple-camera-phone"),
    values: [L("6.5 بوصة", "6.5 inch"), L("256 GB", "256 GB"), L("8 GB", "8 GB"), L("5000 mAh", "5000 mAh"), L("108 ميجابكسل", "108 MP")],
  },
  {
    slug: "large-screen-phone",
    match: nameOf("large-screen-phone"),
    values: [L("6.9 بوصة", "6.9 inch"), L("512 GB", "512 GB"), L("12 GB", "12 GB"), L("5500 mAh", "5500 mAh"), L("200 ميجابكسل", "200 MP")],
  },
];

/** Ishara's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("هواتف ذكية وأجهزة لوحية وساعات ذكية", "Smartphones, tablets and smartwatches")],
  hero: {
    alt: L("هاتف ذكي بلون بنفسجي واقف على قاعدة من الحجر الفاتح", "A violet smartphone standing on a pale stone block"),
    title: L("هواتف وأجهزة لوحية وساعات ذكية", "Phones, tablets and smartwatches"),
    line: L("اختر الجهاز وقارن المواصفات قبل الشراء.", "Pick a device and compare the specs before you buy."),
    cta: L("تسوّق الهواتف", "Shop phones"),
  },
  categories: {
    title: L("تسوّق حسب الجهاز", "Shop by device"),
    line: L("هواتف وأجهزة لوحية وساعات وإكسسوارات.", "Phones, tablets, watches and accessories."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث الأجهزة في المتجر.", "The newest devices in the shop."),
    },
  },
  story: {
    alt: L("هاتف ذكي بجانب كابل شحن وعلبة سماعات على سطح حجري", "A smartphone beside a charging cable and an earbuds case on a stone surface"),
    title: L("الهاتف وما يحتاجه", "The phone and what it needs"),
    text: L("جرابات وشواحن وكابلات وسماعات تناسب هاتفك.", "Cases, chargers, cables and earbuds to go with your phone."),
    cta: L("تسوّق الإكسسوارات", "Shop accessories"),
  },
  banner: {
    alt: L("جهاز لوحي وساعة ذكية على مكتب خشبي فاتح", "A tablet and a smartwatch on a pale wooden desk"),
    title: L("أجهزة لوحية وساعات ذكية", "Tablets and smartwatches"),
    line: L("شاشات للقراءة والرسم، وساعات للمتابعة اليومية.", "Screens for reading and drawing, and watches for every day."),
    cta: L("تصفّح الأجهزة", "Browse devices"),
  },
  newsletter: {
    title: L("أجهزة جديدة", "New devices"),
    line: L("رسالة عند وصول أجهزة جديدة إلى المتجر.", "A letter when new devices arrive in the shop."),
  },
  footer: { line: L("هواتف ذكية وأجهزة لوحية وساعات ذكية وإكسسوارات.", "Smartphones, tablets, smartwatches and accessories.") },
  about: {
    title: L("هواتف وأجهزة لوحية وساعات", "Phones, tablets and watches"),
    line: L("أجهزة ذكية وإكسسواراتها في متجر واحد.", "Smart devices and their accessories in one shop."),
    alt: L("هواتف ذكية بألوان مختلفة واقفة في صف على رف", "Smartphones in different finishes standing in a row on a shelf"),
    text: L(
      "نختار هواتف ذكية وأجهزة لوحية وساعات ذكية، ومعها الجرابات والشواحن والسماعات.\nوتجد مواصفات كل جهاز وألوانه وسعاته في صفحته، لتختار ما يناسبك.",
      "We choose smartphones, tablets and smartwatches, with the cases, chargers and earbuds that go with them.\nEach device's page lists its specs, finishes and storage sizes, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي جهاز أو مواصفة.", "Ask us about any device or spec."),
  },
  faq: {
    line: L("المواصفات والألوان والطلبات.", "Specs, finishes and orders."),
    items: [
      { question: L("أين أجد مواصفات كل جهاز؟", "Where do I find a device's specs?"), answer: L("في صفحة كل منتج، وتقارن الصفحة الرئيسية بين عدد من الهواتف.", "On each product's page; the home page also compares several phones.") },
      { question: L("هل تتوفر سعات وألوان مختلفة؟", "Are there other storage sizes and finishes?"), answer: L("تظهر السعات والألوان المتاحة في صفحة كل منتج.", "The storage sizes and finishes on offer are shown on each product's page.") },
      { question: L("كيف أختار الإكسسوار المناسب لهاتفي؟", "How do I choose an accessory for my phone?"), answer: L("تذكر صفحة كل إكسسوار الأجهزة التي يناسبها، واسألنا إن لم تجد هاتفك.", "Each accessory's page lists the devices it fits; ask us if yours is not there.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "hero-cta-2": L("وصل حديثًا", "New in"),
    "compare-title": L("قارن بين الهواتف", "Compare phones"),
    "compare-line": L("الشاشة والسعة والبطارية والكاميرا، جنبًا إلى جنب.", "Screen, storage, battery and camera, side by side."),
    "compare-cta": L("كل الهواتف", "All phones"),
    ...Object.fromEntries(SPEC_ROW_NAMES.map((name, i) => [`spec-row-${i + 1}`, name])),
    ...Object.fromEntries(
      COMPARED.flatMap(({ match, values }, i) => [
        [`spec-${i + 1}-match`, match],
        ...values.map((value, k) => [`spec-${i + 1}-v${k + 1}`, value] as const),
      ]),
    ),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    story: scene("story"),
    banner: scene("banner"),
    about: scene("hero-wide"),
  },
};

const catalogue = demoStore({
  name: L("إشارة", "Ishara"),
  description: L("هواتف ذكية وأجهزة لوحية وساعات ذكية وإكسسوارات.", "Smartphones, tablets, smartwatches and accessories."),
  categories: [
    ["phones", "هواتف ذكية", "Smartphones", scene("tile-1")],
    ["tablets", "أجهزة لوحية", "Tablets", scene("tile-2")],
    ["watches", "ساعات ذكية", "Smartwatches", scene("tile-3")],
    ["accessories", "إكسسوارات الهاتف", "Phone accessories", scene("tile-4")],
  ],
  products: devices.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === devices[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
