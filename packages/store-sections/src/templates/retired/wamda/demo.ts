/**
 * Wamda's demo store and its own content (`wamda`, an alternate template of
 * the `chargers-cables` niche: wall and car chargers, cables, power banks,
 * wireless chargers, adapters and hubs; no niche pack).
 *
 * Photos: not made yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/chargers-cables-wamda/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (copper, cable
 * graphite, PVC grey, insulation grey, with a touch of charge-lamp amber).
 * Packshots are white 1:1 on one seamless white paper, shown whole on the
 * 3:4 stage (`STAGE_PAPER`, contain). They go to
 * `library-media/editions/chargers-cables-wamda/` (`editionPhoto`), never
 * shared with Kabl, the niche's primary. Check each by eye before upload: no
 * people, hands or other body parts, no text, numbers, logos or brand-like
 * marks on a plug, brick or screen (no screen shows anything).
 * Slots: the hero's two capsule photos are `scene-hero-wide` (a coil of
 * braided cable, close) and `scene-hero-cap-2` (cable ends, close); the
 * categories' photos are `scene-tile-1..6` in category order; the two-tone
 * banner is `scene-banner` (power banks); the story is `scene-story` (cables
 * on a desk tray); the About page is `scene-hero-tall`.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the products, true for any chargers and
 * cables shop, simple MSA, connector names in Latin script. It states no
 * wattage, speed, standard, certification, warranty or "original" claim, and
 * holds no rating, count, service, delivery or return term. No copy holds the
 * theme's name («ومضة»), which the Liquid checks forbid in section
 * settings.
 * No React here.
 */
import { L } from "../../../designs/_kit";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "chargers-cables-wamda";
/**
 * Photos made again after the check by eye (2026-12-17): the wall chargers
 * first came with US flat prongs (Egypt uses the round two-pin Europlug), the
 * micro-USB plug read as USB-C, and five scenes had stamped marks on plugs or
 * extra products. Uploads never overwrite, so these point at the later file.
 */
const REMADE: Readonly<Record<string, string>> = {
  "usb-c-wall-charger": "usb-c-wall-charger-2",
  "dual-port-wall-charger": "dual-port-wall-charger-2",
  "micro-usb-cable": "micro-usb-cable-2",
  "scene-hero-cap-2": "scene-hero-cap-2-r",
  "scene-tile-3": "scene-tile-3-2",
  "scene-tile-5": "scene-tile-5-2",
  "scene-banner": "scene-banner-2",
  "scene-story": "scene-story-2",
};
const file = (name: string) => REMADE[name] ?? name;
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/** The connector board's five tiles: their names (also the words a category name must hold) and lines. */
const CONNECTORS: readonly { name: ReturnType<typeof L>; line: ReturnType<typeof L> }[] = [
  { name: L("USB-C", "USB-C"), line: L("طرف بيضاوي صغير يدخل بأي اتجاه", "A small oval plug that fits either way up") },
  { name: L("Lightning", "Lightning"), line: L("طرف مسطّح رفيع يدخل بأي اتجاه", "A thin flat plug that fits either way up") },
  { name: L("Micro-USB", "Micro-USB"), line: L("طرف صغير بحافتين مائلتين", "A small plug with two slanted sides") },
  { name: L("USB-A", "USB-A"), line: L("الطرف المستطيل الكبير", "The large rectangular plug") },
  { name: L("لاسلكي", "Wireless"), line: L("بلا كابل: يوضع الجهاز على قاعدة الشحن", "No cable: the device sits on the charging pad") },
];
/** The board's device chips (their names are also the words a category name or a search must hold). */
const DEVICES = [L("هاتف", "Phone"), L("جهاز لوحي", "Tablet"), L("حاسوب محمول", "Laptop"), L("سيارة", "Car")];

/** Wamda's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("شواحن وكابلات وباور بانك وقواعد شحن لاسلكي", "Chargers, cables, power banks and wireless charging pads")],
  hero: {
    alt: L("لفّة كابل مضفّر نحاسي اللون عن قرب", "A coil of copper-coloured braided cable, close up"),
    title: L("شواحن", "Chargers,"),
    line: L("شواحن حائط وسيارة، وكابلات بأطراف مختلفة، ومحوّلات وموزّعات.", "Wall and car chargers, cables with different ends, adapters and hubs."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: {
    title: L("تسوّق حسب النوع", "Shop by type"),
    line: L("من الشاحن إلى الكابل والمحوّل.", "From the charger to the cable and the adapter."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث أدوات الشحن في المتجر.", "The newest charging gear in the shop."),
    },
  },
  banner: {
    alt: L(
      "ثلاثة باور بانك بلا علامات بألوان الرمادي والنحاسي على سطح خرساني فاتح",
      "Three unmarked power banks in grey and copper on a pale concrete surface",
    ),
    title: L("باور بانك بأحجام مختلفة", "Power banks in different sizes"),
    line: L("نحيفة للجيب، أو بكابل مدمج، أو مغناطيسية لاسلكية.", "Slim for a pocket, with a built-in cable, or magnetic and wireless."),
    cta: L("كل المنتجات", "All products"),
  },
  story: {
    alt: L(
      "كابلات ملفوفة بأطوال مختلفة مرتّبة في صينية مكتب رمادية",
      "Coiled cables of different lengths arranged in a grey desk tray",
    ),
    title: L("كابلات بأطوال وأطراف مختلفة", "Cables in different lengths and ends"),
    text: L(
      "كابلات قصيرة للحقيبة وطويلة للمكتب، مضفّرة أو مطاطية، بأطراف USB-C وLightning وMicro-USB.",
      "Short cables for a bag and long ones for a desk, braided or rubber, with USB-C, Lightning and Micro-USB ends.",
    ),
    cta: L("تسوّق الآن", "Shop now"),
  },
  newsletter: {
    title: L("جديد الشواحن والكابلات", "New chargers and cables"),
    line: L("رسالة عند وصول منتجات جديدة إلى المتجر.", "A letter when new products arrive in the shop."),
  },
  footer: { line: L("شواحن وكابلات وباور بانك ومحوّلات.", "Chargers, cables, power banks and adapters.") },
  about: {
    title: L("شواحن وكابلات وملحقات الشحن", "Chargers, cables and charging accessories"),
    line: L("للهاتف والجهاز اللوحي والحاسوب والسيارة.", "For phones, tablets, laptops and cars."),
    alt: L(
      "شاحن حائط وكابل نحاسي اللون على سطح رمادي فاتح بجانب صينية مكتب",
      "A wall charger and a copper-coloured cable on a pale grey surface beside a desk tray",
    ),
    text: L(
      "نختار الشواحن والكابلات والباور بانك والمحوّلات للاستخدام اليومي.\nوتجد في صفحة كل منتج نوع الطرف وطول الكابل وما يذكره المتجر من مواصفات، لتختار ما يناسب جهازك.",
      "We choose chargers, cables, power banks and adapters for everyday use.\nEach product's page lists its connector, its cable length and the details the shop gives, so you can choose what suits your device.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن الطرف المناسب لجهازك.", "Ask us which connector suits your device."),
  },
  faq: {
    line: L("الأطراف والمنتجات والطلبات.", "Connectors, products and orders."),
    items: [
      { question: L("كيف أعرف الطرف المناسب لجهازي؟", "How do I know which connector my device needs?"), answer: L("قارن منفذ جهازك بأشكال الأطراف في الصفحة الرئيسية، أو تواصل معنا.", "Match your device's port to the connector shapes on the home page, or contact us.") },
      { question: L("أين أجد قدرة الشاحن وطول الكابل؟", "Where do I find a charger's power and a cable's length?"), answer: L("في صفحة كل منتج، كما يكتبها المتجر.", "On each product's page, as the shop lists them.") },
      { question: L("هل يمكنني السؤال عن منتج قبل الطلب؟", "Can I ask about a product before ordering?"), answer: L("نعم، تواصل معنا من صفحة التواصل.", "Yes, contact us from the contact page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "hero-mid": L("وكابلات", "cables"),
    "hero-end": L("وباور بانك", "and power banks"),
    "connectors-title": L("اختر الطرف المناسب لجهازك", "Find your connector"),
    "connectors-line": L("قارن شكل المنفذ في جهازك بالأشكال هنا، ثم اختر.", "Match the port on your device to a shape here, then shop."),
    ...Object.fromEntries(CONNECTORS.flatMap((c, i) => [[`connector-${i + 1}`, c.name], [`connector-${i + 1}-line`, c.line]])),
    "devices-title": L("حسب الجهاز", "By device"),
    ...Object.fromEntries(DEVICES.map((name, i) => [`device-${i + 1}`, name])),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    banner: scene("banner"),
    story: scene("story"),
    about: scene("hero-tall"),
    custom: { "hero-cap-2": scene("hero-cap-2") },
  },
};

type Item = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, none of them a power bank; the power banks come last, so the
 * category row (the 4th category) repeats none of the two grids.
 */
const items: Item[] = [
  ["usb-c-wall-charger", "wall-chargers", "شاحن حائط USB-C", "USB-C wall charger", 320, "شاحن حائط صغير بمنفذ USB-C واحد.", "A small wall charger with one USB-C port."],
  ["braided-usb-c-cable", "cables", "كابل USB-C مضفّر", "Braided USB-C cable", 220, "كابل USB-C إلى USB-C بغلاف مضفّر.", "A USB-C to USB-C cable with a braided jacket."],
  ["wireless-charging-pad", "wireless", "قاعدة شحن لاسلكي دائرية", "Round wireless charging pad", 450, "قاعدة دائرية مسطّحة مع كابل USB-C.", "A flat round pad with a USB-C cable."],
  ["dual-port-car-charger", "car-chargers", "شاحن سيارة بمنفذين", "Dual-port car charger", 260, "شاحن سيارة بمنفذ USB-C ومنفذ USB-A.", "A car charger with one USB-C and one USB-A port."],
  ["usb-c-hub", "adapters-hubs", "موزّع USB-C", "USB-C hub", 650, "موزّع صغير بكابل USB-C قصير وعدة منافذ.", "A small hub with a short USB-C cable and several ports."],
  ["usb-c-to-lightning-cable", "cables", "كابل USB-C إلى Lightning", "USB-C to Lightning cable", 240, "كابل بطرف USB-C وطرف Lightning.", "A cable with a USB-C end and a Lightning end."],
  ["dual-port-wall-charger", "wall-chargers", "شاحن حائط بمنفذين", "Dual-port wall charger", 420, "شاحن حائط بمنفذ USB-C ومنفذ USB-A.", "A wall charger with one USB-C and one USB-A port."],
  ["wireless-charging-stand", "wireless", "حامل شحن لاسلكي", "Wireless charging stand", 560, "حامل مائل يقف عليه الهاتف أثناء الاستخدام.", "An angled stand that holds the phone upright."],
  ["coiled-cable-car-charger", "car-chargers", "شاحن سيارة بكابل حلزوني", "Car charger with coiled cable", 310, "شاحن سيارة بكابل حلزوني مثبّت.", "A car charger with a fixed coiled cable."],
  ["usb-c-to-usb-a-adapter", "adapters-hubs", "محوّل USB-C إلى USB-A", "USB-C to USB-A adapter", 120, "محوّل صغير من USB-C إلى USB-A.", "A small adapter from USB-C to USB-A."],
  ["micro-usb-cable", "cables", "كابل Micro-USB", "Micro-USB cable", 130, "كابل USB-A إلى Micro-USB بغلاف مطاطي.", "A USB-A to Micro-USB cable with a rubber jacket."],
  ["laptop-usb-c-charger", "wall-chargers", "شاحن حاسوب محمول USB-C", "USB-C laptop charger", 890, "شاحن حائط أكبر حجمًا بكابل USB-C طويل.", "A larger wall charger with a long USB-C cable."],
  ["three-device-wireless-stand", "wireless", "قاعدة شحن لاسلكي لثلاثة أجهزة", "Three-device wireless stand", 1250, "قاعدة واحدة بثلاثة أماكن لثلاثة أجهزة.", "One stand with three places for three devices."],
  ["car-mount-wireless-charger", "car-chargers", "حامل سيارة بشاحن لاسلكي", "Car mount with wireless charger", 780, "حامل للهاتف يُثبّت في فتحة التكييف.", "A phone mount that clips to an air vent."],
  ["four-port-usb-a-hub", "adapters-hubs", "موزّع USB-A بأربعة منافذ", "Four-port USB-A hub", 380, "موزّع بأربعة منافذ USB-A في صف واحد.", "A hub with four USB-A ports in one row."],
  ["slim-power-bank", "power-banks", "باور بانك نحيف", "Slim power bank", 690, "باور بانك مسطّح بمنفذ USB-C.", "A flat power bank with a USB-C port."],
  ["power-bank-built-in-cable", "power-banks", "باور بانك بكابل مدمج", "Power bank with built-in cable", 820, "باور بانك بكابل USB-C قصير مثبّت فيه.", "A power bank with a short USB-C cable built in."],
  ["magnetic-wireless-power-bank", "power-banks", "باور بانك مغناطيسي لاسلكي", "Magnetic wireless power bank", 1150, "باور بانك يُثبّت على ظهر الهاتف بالمغناطيس.", "A power bank that holds to the back of a phone with magnets."],
];

const catalogue = demoStore({
  name: L("ومضة", "Wamda"),
  description: L("شواحن وكابلات وباور بانك ومحوّلات.", "Chargers, cables, power banks and adapters."),
  categories: [
    ["wall-chargers", "شواحن حائط", "Wall chargers", scene("tile-1")],
    ["car-chargers", "شواحن سيارة", "Car chargers", scene("tile-2")],
    ["cables", "كابلات", "Cables", scene("tile-3")],
    ["power-banks", "باور بانك", "Power banks", scene("tile-4")],
    ["wireless", "شواحن لاسلكية", "Wireless chargers", scene("tile-5")],
    ["adapters-hubs", "محوّلات وموزّعات", "Adapters and hubs", scene("tile-6")],
  ],
  products: items.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === items[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
