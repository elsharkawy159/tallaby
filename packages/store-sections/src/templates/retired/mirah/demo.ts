/**
 * Mirah's demo store and its own content (`mirah`, an alternate template of
 * the `makeup` niche: lipsticks and glosses, blush, eyeshadow, nail polish,
 * foundation and concealer, mascara and liners, brushes and sponges; no niche
 * pack).
 *
 * Photos: not made yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/makeup-mirah/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (ultraviolet,
 * lilac, powder, with clear and lilac acrylic and the colours of the
 * products themselves). Packshots are 1:1 on one pale lilac acrylic sheet,
 * the product centred with room on both sides, shown on the 3:4 cover frame
 * (`STAGE_PAPER`). They go to `library-media/editions/makeup-mirah/`
 * (`editionPhoto`), never shared with Beauty Bold, the niche's primary. Check
 * each by eye before upload: no people, faces, lips, eyes, hands, nails, skin
 * or any other body part, no text, labels or logos.
 * Slots: the hero is `scene-hero` (1:1, on the hero's stage); the categories'
 * photos are `scene-tile-1..8` in category order; the story's round photo is
 * `scene-story` (1:1); the banner is `scene-banner` (brushes in a cup); the
 * newsletter's photo is `scene-newsletter` (swatch smears on paper); the
 * About page is `scene-about` (4:5).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the products, true for any makeup shop,
 * simple MSA. It claims no finish that lasts, no water resistance, no skin
 * benefit or result, and holds no rating, count, service, delivery or return
 * term. No copy holds the theme's name («مرآة»), which the Liquid checks forbid
 * in section settings, so no alt text says "mirror" in Arabic. No React here.
 */
import { L } from "../../../designs/_kit";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";
import { SHADE_DEFAULTS } from "./sections/shade-wall";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "makeup-mirah";
/**
 * Packshots made again after the check by eye (2026-12-17): the first long
 * items ran across the whole square, so the 3:4 card cut their ends. Uploads
 * never overwrite, so these use the `-2` file.
 */
const REMADE: ReadonlySet<string> = new Set(["lip-liner", "eyeliner-pen", "kohl-pencil", "powder-brush", "eyeshadow-brush"]);
const file = (name: string) => (REMADE.has(name) ? `${name}-2` : name);
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/** The shade wall's names, family by family: `custom.shade-F-N` (the colours are the section's own settings). */
const SHADE_NAMES = Object.fromEntries(
  SHADE_DEFAULTS.flatMap((family, f) => family.map(([ar, en], n) => [`shade-${f + 1}-${n + 1}`, L(ar, en)])),
);

/** Mirah's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("أحمر شفاه وظلال عيون وطلاء أظافر وفرش مكياج", "Lipsticks, eyeshadow, nail polish and makeup brushes")],
  hero: {
    alt: L(
      "عبوات أحمر شفاه وزجاجات طلاء أظافر بلا ملصقات على مكعب أكريليك ليلكي",
      "Unlabelled lipsticks and nail polish bottles on a lilac acrylic block",
    ),
    title: L("اختر درجتك من المكياج", "Find your makeup shade"),
    line: L("أحمر شفاه وأحمر خدود وظلال عيون وطلاء أظافر بدرجات مختلفة.", "Lipsticks, blush, eyeshadow and nail polish in a range of shades."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  categories: {
    title: L("تسوّق حسب المنتج", "Shop by product"),
    line: L("من أحمر الشفاه إلى الفرش.", "From lipstick to brushes."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث منتجات المكياج في المتجر.", "The newest makeup in the shop."),
    },
  },
  story: {
    alt: L(
      "طاولة زينة عليها لوحة ظلال مفتوحة وعبوات أحمر شفاه وفرش",
      "A vanity table with an open eyeshadow palette, lipsticks and brushes",
    ),
    title: L("مكياج وأدوات في مكان واحد", "Makeup and tools in one place"),
    text: L(
      "أحمر شفاه وكريم أساس وماسكرا، ومعها الفرش والإسفنج.\nوفي صفحة كل منتج صوره ودرجاته وطريقة استخدامه.",
      "Lipsticks, foundation and mascara, with the brushes and sponges to go with them.\nEach product's page shows its photos, shades and how to use it.",
    ),
    cta: L("من نحن", "About us"),
  },
  banner: {
    alt: L(
      "فرش مكياج بأحجام مختلفة في كوب من الأكريليك الشفاف على طاولة ليلكية",
      "Makeup brushes of different sizes in a clear acrylic cup on a lilac table",
    ),
    title: L("فرش وإسفنج للمكياج", "Makeup brushes and sponges"),
    line: L("فرش للبودرة والظلال، وإسفنج لكريم الأساس.", "Brushes for powder and shadow, sponges for foundation."),
    cta: L("كل المنتجات", "All products"),
  },
  newsletter: {
    title: L("جديد الدرجات والمنتجات", "New shades and products"),
    line: L("رسالة عند وصول درجات ومنتجات جديدة إلى المتجر.", "A letter when new shades and products arrive in the shop."),
  },
  footer: { line: L("أحمر شفاه وظلال وطلاء أظافر وفرش مكياج.", "Lipsticks, eyeshadow, nail polish and makeup brushes.") },
  about: {
    title: L("منتجات المكياج", "Makeup products"),
    line: L("من أحمر الشفاه إلى الفرش.", "From lipstick to brushes."),
    alt: L(
      "درج طاولة زينة مفتوح فيه عبوات أحمر شفاه ولوحات ظلال وفرش مرتبة",
      "An open vanity drawer with lipsticks, eyeshadow palettes and brushes in neat rows",
    ),
    text: L(
      "نختار أحمر الشفاه وظلال العيون وطلاء الأظافر وأدوات المكياج بدرجات مختلفة.\nوتجد في صفحة كل منتج صوره ودرجاته وطريقة استخدامه، لتختار ما يناسبك.",
      "We choose lipsticks, eyeshadow, nail polish and makeup tools in a range of shades.\nEach product's page shows its photos, shades and how to use it, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو درجة.", "Ask us about any product or shade."),
  },
  faq: {
    line: L("الدرجات والاستخدام والطلبات.", "Shades, use and orders."),
    items: [
      { question: L("كيف أختار الدرجة المناسبة؟", "How do I choose the right shade?"), answer: L("اقرأ وصف كل منتج ودرجاته في صفحته، وتواصل معنا إذا احتجت إلى مساعدة.", "Read each product's description and shades on its page, and contact us if you need help.") },
      { question: L("هل ألوان الصور مثل ألوان المنتج تمامًا؟", "Do the colours in the photos match the product exactly?"), answer: L("قد تختلف الألوان قليلًا حسب إضاءة الشاشة.", "Colours can look a little different depending on your screen.") },
      { question: L("أين أجد مكوّنات المنتج؟", "Where do I find a product's ingredients?"), answer: L("في صفحة كل منتج، كما يكتبها المتجر.", "On each product's page, as the shop lists them.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "shades-title": L("تسوّق حسب اللون", "Shop by colour"),
    ...SHADE_NAMES,
    "newsletter-alt": L("لطخات من أحمر الشفاه وظلال العيون بألوان مختلفة على ورق أبيض", "Swatches of lipstick and eyeshadow in different colours on white paper"),
  },
  photos: {
    hero: { wide: scene("hero"), tall: scene("about") },
    banner: scene("banner"),
    story: scene("story"),
    about: scene("about"),
    custom: { newsletter: scene("newsletter") },
  },
};

type Item = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, none of them a nail polish; the nails (the 4th category) come
 * later, so the category row repeats none of the two grids.
 */
const items: Item[] = [
  ["matte-lipstick", "lipsticks", "أحمر شفاه مطفي", "Matte lipstick", 220, "أحمر شفاه مطفي في عبوة معدنية.", "A matte lipstick in a metal case."],
  ["powder-blush", "blush", "أحمر خدود بودرة", "Powder blush", 240, "أحمر خدود مضغوط في علبة صغيرة بغطاء.", "A pressed blush in a small lidded compact."],
  ["eyeshadow-palette-12", "eyeshadow", "لوحة ظلال من ١٢ لونًا", "12-shade eyeshadow palette", 420, "لوحة ظلال عيون مضغوطة من ١٢ لونًا.", "A pressed eyeshadow palette of 12 shades."],
  ["clear-lip-gloss", "gloss", "ملمّع شفاه شفاف", "Clear lip gloss", 150, "ملمّع شفاه شفاف في أنبوب بقضيب.", "A clear gloss in a wand tube."],
  ["liquid-foundation", "base", "كريم أساس سائل", "Liquid foundation", 380, "كريم أساس سائل في زجاجة بمضخة.", "A liquid foundation in a pump bottle."],
  ["black-mascara", "lashes", "ماسكرا سوداء", "Black mascara", 210, "ماسكرا بفرشاة مقوّسة في أنبوب.", "A mascara with a curved brush, in a tube."],
  ["powder-brush", "tools", "فرشاة بودرة", "Powder brush", 260, "فرشاة بشعيرات كثيفة للبودرة وأحمر الخدود.", "A dense brush for powder and blush."],
  ["satin-lipstick", "lipsticks", "أحمر شفاه ساتان", "Satin lipstick", 230, "أحمر شفاه بلمعة خفيفة في عبوة معدنية.", "A soft-sheen lipstick in a metal case."],
  ["red-nail-polish", "nails", "طلاء أظافر أحمر", "Red nail polish", 120, "طلاء أظافر في زجاجة بفرشاة.", "A nail polish in a bottle with a brush."],
  ["cream-blush", "blush", "أحمر خدود كريمي", "Cream blush", 250, "أحمر خدود كريمي في برطمان صغير.", "A cream blush in a small jar."],
  ["liquid-concealer", "base", "كونسيلر سائل", "Liquid concealer", 260, "كونسيلر سائل في أنبوب بقضيب.", "A liquid concealer in a wand tube."],
  ["beige-nail-polish", "nails", "طلاء أظافر بيج", "Beige nail polish", 120, "طلاء أظافر بيج في زجاجة بفرشاة.", "A beige nail polish in a bottle with a brush."],
  ["tinted-lip-gloss", "gloss", "ملمّع شفاه ملوّن", "Tinted lip gloss", 170, "ملمّع شفاه وردي في أنبوب بقضيب.", "A pink gloss in a wand tube."],
  ["eyeliner-pen", "lashes", "محدد عيون قلم", "Eyeliner pen", 190, "محدد عيون سائل بطرف رفيع.", "A liquid eyeliner with a fine tip."],
  ["quad-eyeshadow", "eyeshadow", "لوحة ظلال من ٤ ألوان", "4-shade eyeshadow palette", 260, "لوحة ظلال صغيرة من ٤ ألوان.", "A small palette of 4 shades."],
  ["makeup-sponge", "tools", "إسفنجة مكياج", "Makeup sponge", 90, "إسفنجة مكياج بشكل بيضاوي.", "An oval makeup sponge."],
  ["lip-liner", "lipsticks", "قلم تحديد الشفاه", "Lip liner", 140, "قلم تحديد بلون وردي داكن.", "A liner pencil in deep rose."],
  ["shimmer-lip-gloss", "gloss", "ملمّع شفاه بلمعة ذهبية", "Gold shimmer lip gloss", 180, "ملمّع شفاه بلمعة ذهبية في أنبوب بقضيب.", "A gold shimmer gloss in a wand tube."],
  ["blush-stick", "blush", "أحمر خدود قلم", "Blush stick", 230, "أحمر خدود كريمي في عبوة قلم.", "A cream blush in a twist-up stick."],
  ["kohl-pencil", "lashes", "قلم كحل أسود", "Black kohl pencil", 120, "قلم كحل أسود بغطاء.", "A black kohl pencil with a cap."],
  ["top-coat", "nails", "طبقة لامعة للأظافر", "Glossy top coat", 130, "طبقة شفافة لامعة توضع فوق الطلاء.", "A clear glossy coat that goes over the polish."],
  ["foundation-stick", "base", "كريم أساس قلم", "Foundation stick", 340, "كريم أساس في عبوة قلم.", "A foundation in a twist-up stick."],
  ["eyeshadow-brush", "tools", "فرشاة ظلال العيون", "Eyeshadow brush", 110, "فرشاة صغيرة لظلال العيون.", "A small brush for eyeshadow."],
  ["single-eyeshadow", "eyeshadow", "ظل عيون منفرد", "Single eyeshadow", 110, "ظل عيون مضغوط في علبة صغيرة.", "A pressed eyeshadow in a small compact."],
];

const catalogue = demoStore({
  name: L("مرآة", "Mirah"),
  description: L("أحمر شفاه وظلال عيون وطلاء أظافر وأدوات مكياج.", "Lipsticks, eyeshadow, nail polish and makeup tools."),
  // The first four are the shade wall's families (lips, cheeks, eyes, nails), in its order; the 4th is the category row's.
  categories: [
    ["lipsticks", "أحمر الشفاه", "Lipsticks", scene("tile-1")],
    ["blush", "أحمر الخدود", "Blush", scene("tile-2")],
    ["eyeshadow", "ظلال العيون", "Eyeshadow", scene("tile-3")],
    ["nails", "طلاء الأظافر", "Nail polish", scene("tile-4")],
    ["gloss", "ملمّع الشفاه", "Lip gloss", scene("tile-5")],
    ["base", "كريم الأساس والكونسيلر", "Foundation and concealer", scene("tile-6")],
    ["lashes", "الماسكرا ومحددات العيون", "Mascara and liners", scene("tile-7")],
    ["tools", "الفرش والإسفنج", "Brushes and sponges", scene("tile-8")],
  ],
  products: items.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === items[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
