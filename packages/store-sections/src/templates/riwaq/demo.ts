/**
 * Riwaq's demo store and its own content (`riwaq`, an alternate template of
 * the `modest-wear` niche: abayas, isdals, galabeyas and kaftans, modest sets,
 * hijabs and scarves; no niche pack).
 *
 * Photos: not made yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/modest-wear-riwaq/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (limestone, lattice
 * sand, smoke, abaya black, chalk, brass, with natural cloth colours). Packshots
 * are neat flat-lays seen from above on one seamless chalk paper
 * (`STAGE_PAPER`), shown on the square 1:1 stage. They go to
 * `library-media/editions/modest-wear-riwaq/` (`editionPhoto`), never shared
 * with Sitara, the niche's primary, or Duha. Check each by eye before upload:
 * no people, hands or other body parts, no mannequins or body forms, no text,
 * labels or logos.
 * Slots: the hero's three slides are `scene-hero-wide` (the rail of abayas on
 * hangers; phone crop `scene-hero-tall`), `scene-slide-1` (folded isdals) and
 * `scene-slide-2` (embroidery); the categories' photos are `scene-tile-1..5` in
 * category order; the cloth board's four swatches are `scene-swatch-1..4`
 * (crepe, cotton, linen, satin close-ups); the banner is `scene-banner` (the
 * alcove with lattice light); the About page is `scene-about`.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the garments and their cloth, true for any
 * modest-wear shop, simple MSA, gender-neutral imperatives. It makes no
 * religious claim, says nothing of the body or how a garment fits it, claims
 * no fabric property (opaque, breathable, wrinkle-free), and holds no rating,
 * count, service, delivery or return term. No copy holds the theme's name
 * («رواق»), which the Liquid checks forbid in section settings. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "modest-wear-riwaq";
/**
 * Photos made a second time after the check by eye (2026-12-17): the first
 * versions failed it (neck labels in the hero rail, an isdal that read as a
 * blanket, towel-like stacks), and uploads never overwrite, so these use the
 * `-2` file.
 */
const REMADE: ReadonlySet<string> = new Set(["dusty-rose-isdal", "scene-hero-wide", "scene-slide-1", "scene-about"]);
const file = (name: string) => (REMADE.has(name) ? `${name}-2` : name);
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

const NEW = "/products?sort=newest";

/** Riwaq's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("عبايات وإسدالات وجلابيات وطرح", "Abayas, isdals, galabeyas and hijabs")],
  // The slides' buttons go to these, in order (not drawn in the header).
  nav: [
    { label: L("وصل حديثًا", "New in"), href: NEW },
    { label: L("كل المنتجات", "All products"), href: "/products" },
    { label: L("كل المنتجات", "All products"), href: "/products" },
  ],
  hero: {
    alt: L(
      "عبايات بألوان هادئة على شماعات خشبية معلّقة على حامل نحاسي أمام جدار من الحجر الفاتح",
      "Abayas in quiet colours on wooden hangers along a brass rail, in front of a pale stone wall",
    ),
    eyebrow: L("وصل حديثًا", "New in"),
    title: L("عبايات وإسدالات وجلابيات", "Abayas, isdals and galabeyas"),
    line: L("قطع طويلة واسعة بأكمام طويلة، لكل يوم وللمناسبات.", "Long, loose pieces with long sleeves, for every day and for occasions."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  slides: [
    {
      alt: L("إسدالات مطوية في كومة على طاولة خشبية", "Folded isdals in a stack on a wooden table"),
      eyebrow: L("الإسدالات", "Isdals"),
      title: L("إسدالات بقطعة واحدة", "One-piece isdals"),
      line: L("بألوان هادئة وخامات قطنية.", "In quiet colours and cotton cloths."),
      cta: L("كل المنتجات", "All products"),
    },
    {
      alt: L("تطريز بخيوط ذهبية على كم عباية سوداء، صورة قريبة", "Gold thread embroidery on the sleeve of a black abaya, close up"),
      eyebrow: L("المطرّز", "Embroidered"),
      title: L("عبايات مطرّزة", "Embroidered abayas"),
      line: L("تطريز على الأكمام والأطراف.", "Embroidery on the sleeves and edges."),
      cta: L("كل المنتجات", "All products"),
    },
  ],
  categories: {
    title: L("تسوّق حسب القطعة", "Shop by piece"),
    line: L("عبايات وإسدالات وجلابيات وأطقم وطرح.", "Abayas, isdals, galabeyas, sets and hijabs."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القطع في المتجر.", "The newest pieces in the shop."),
    },
  },
  features: {
    eyebrow: L("الخامات", "The fabrics"),
    title: L("تسوّق حسب القماش", "Shop by fabric"),
    line: L("خامة كل قطعة مكتوبة في صفحتها.", "Each piece's page lists its fabric."),
    items: [
      { title: L("كريب", "Crepe"), line: L("عبايات مفتوحة ويومية من الكريب.", "Open and everyday abayas in crepe.") },
      { title: L("قطن", "Cotton"), line: L("إسدالات من القطن بألوان هادئة.", "Cotton isdals in quiet colours.") },
      { title: L("كتان", "Linen"), line: L("جلابيات وقفاطين من الكتان.", "Galabeyas and kaftans in linen.") },
      { title: L("ساتان", "Satin"), line: L("أطقم من قطعتين من الساتان.", "Two-piece sets in satin.") },
    ],
  },
  banner: {
    alt: L(
      "ركن تبديل بقوس حجري، ضوء يمرّ من مشربية خشبية على عباية معلّقة وكرسي صغير",
      "A dressing alcove under a stone arch, light through a wooden lattice onto a hanging abaya and a small stool",
    ),
    eyebrow: L("المناسبات", "Occasions"),
    title: L("عبايات وقفاطين للمناسبات", "Abayas and kaftans for occasions"),
    line: L("قطع مطرّزة وأقمشة ساتان للزيارات والحفلات.", "Embroidered pieces and satin for visits and gatherings."),
    cta: L("كل المنتجات", "All products"),
  },
  story: {
    alt: L(
      "طرح وأوشحة مطوية بألوان رملية ورمادية على رف خشبي",
      "Folded hijabs and scarves in sand and grey tones on a wooden shelf",
    ),
  },
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new pieces first"),
    line: L("رسالة عند وصول قطع جديدة إلى المتجر.", "A letter when new pieces arrive in the shop."),
  },
  footer: { line: L("عبايات وإسدالات وجلابيات وأطقم وطرح.", "Abayas, isdals, galabeyas, sets and hijabs.") },
  about: {
    title: L("ملابس محتشمة طويلة وواسعة", "Long, loose modest wear"),
    line: L("عبايات وإسدالات وجلابيات وأطقم وطرح.", "Abayas, isdals, galabeyas, sets and hijabs."),
    alt: L(
      "طرح وأوشحة مطوية بألوان رملية ورمادية على رف خشبي",
      "Folded hijabs and scarves in sand and grey tones on a wooden shelf",
    ),
    text: L(
      "نختار العبايات والإسدالات والجلابيات والأطقم والطرح للاستخدام اليومي وللمناسبات.\nوتجد في صفحة كل قطعة خامتها وطولها ومقاساتها، لتختار ما يناسبك.",
      "We choose abayas, isdals, galabeyas, sets and hijabs for every day and for occasions.\nEach piece's page lists its fabric, length and sizes, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن طول أو مقاس أو خامة أي قطعة.", "Ask us about the length, size or fabric of any piece."),
  },
  faq: {
    line: L("الأطوال والمقاسات والخامات والطلبات.", "Lengths, sizes, fabrics and orders."),
    items: [
      { question: L("كيف أعرف طول القطعة؟", "How do I find a piece's length?"), answer: L("طول كل قطعة مكتوب في صفحتها.", "Each piece's length is on its page.") },
      { question: L("كيف أختار المقاس؟", "How do I choose my size?"), answer: L("المقاسات المتاحة في صفحة كل قطعة، وتواصل معنا إذا احتجت إلى مساعدة.", "The sizes are on each piece's page; contact us if you need help.") },
      { question: L("أين أجد خامة القطعة؟", "Where do I find a piece's fabric?"), answer: L("في صفحة كل قطعة، كما يكتبها المتجر.", "On each piece's page, as the shop lists it.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "swatch-cta": L("تسوّق", "Shop"),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    slides: [scene("slide-1"), scene("slide-2")],
    banner: scene("banner"),
    story: scene("about"),
    about: scene("about"),
    features: [scene("swatch-1"), scene("swatch-2"), scene("swatch-3"), scene("swatch-4")],
  },
};

type Item = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, none of them a set; the sets come last, so the category row (the
 * 4th category) repeats none of the two grids. Each garment is the cloth its
 * swatch names (crepe abayas, cotton isdals, linen galabeyas, satin sets).
 */
const items: Item[] = [
  ["black-crepe-open-abaya", "abayas", "عباية كريب مفتوحة سوداء", "Black open crepe abaya", 1450, "عباية مفتوحة من الكريب بأكمام واسعة.", "An open crepe abaya with wide sleeves."],
  ["sand-cotton-isdal", "isdals", "إسدال قطن رملي", "Sand cotton isdal", 780, "إسدال بقطعة واحدة من القطن.", "A one-piece cotton isdal."],
  ["olive-linen-galabeya", "galabeyas", "جلابية كتان زيتية", "Olive linen galabeya", 1100, "جلابية واسعة من الكتان بفتحة رقبة مستديرة.", "A loose linen galabeya with a round neckline."],
  ["chiffon-hijab-sand", "hijabs", "طرحة شيفون رملية", "Sand chiffon hijab", 220, "طرحة مستطيلة من الشيفون.", "A rectangular chiffon hijab."],
  ["embroidered-black-abaya", "abayas", "عباية سوداء مطرّزة", "Embroidered black abaya", 2300, "عباية من الكريب بتطريز على الأكمام.", "A crepe abaya with embroidery on the sleeves."],
  ["grey-cotton-isdal", "isdals", "إسدال قطن رمادي", "Grey cotton isdal", 760, "إسدال بقطعة واحدة بغطاء رأس متصل.", "A one-piece isdal with an attached hood."],
  ["ivory-linen-kaftan", "galabeyas", "قفطان كتان عاجي", "Ivory linen kaftan", 1350, "قفطان واسع من الكتان بأكمام واسعة.", "A loose linen kaftan with wide sleeves."],
  ["jersey-hijab-black", "hijabs", "طرحة جيرسيه سوداء", "Black jersey hijab", 240, "طرحة مستطيلة من قماش الجيرسيه.", "A rectangular jersey hijab."],
  ["taupe-crepe-abaya", "abayas", "عباية كريب بلون رمادي دافئ", "Taupe crepe abaya", 1380, "عباية مقفولة من الكريب بحزام من القماش نفسه.", "A closed crepe abaya with a self-fabric belt."],
  ["dusty-rose-isdal", "isdals", "إسدال وردي هادئ", "Dusty rose isdal", 790, "إسدال قطن بطرف مطرّز.", "A cotton isdal with an embroidered edge."],
  ["navy-linen-galabeya", "galabeyas", "جلابية كتان كحلية", "Navy linen galabeya", 1150, "جلابية كتان بأزرار على الصدر.", "A linen galabeya with buttons at the front."],
  ["modal-scarf-sage", "hijabs", "وشاح مودال أخضر هادئ", "Sage modal scarf", 260, "وشاح طويل من المودال بأطراف مخيطة.", "A long modal scarf with stitched edges."],
  ["champagne-satin-set", "sets", "طقم ساتان شامبانيا", "Champagne satin set", 1650, "طقم من قطعتين: قميص طويل وتنورة واسعة.", "A two-piece set: a long shirt and a wide skirt."],
  ["mocha-satin-set", "sets", "طقم ساتان موكا", "Mocha satin set", 1600, "طقم من قطعتين: قميص طويل وبنطلون واسع.", "A two-piece set: a long shirt and wide trousers."],
  ["black-crepe-set", "sets", "طقم كريب أسود", "Black crepe set", 1500, "طقم من قطعتين: كيمونو طويل وبنطلون واسع.", "A two-piece set: a long kimono and wide trousers."],
];

const catalogue = demoStore({
  name: L("رِواق", "Riwaq"),
  description: L("عبايات وإسدالات وجلابيات وأطقم وطرح.", "Abayas, isdals, galabeyas, sets and hijabs."),
  categories: [
    ["abayas", "عبايات", "Abayas", scene("tile-1")],
    ["isdals", "إسدالات", "Isdals", scene("tile-2")],
    ["galabeyas", "جلابيات وقفاطين", "Galabeyas & kaftans", scene("tile-3")],
    ["sets", "أطقم", "Sets", scene("tile-4")],
    ["hijabs", "طرح وأوشحة", "Hijabs & scarves", scene("tile-5")],
  ],
  products: items.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === items[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
