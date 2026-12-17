/**
 * Hindam's demo store and its own content (`hindam`, the second alternate
 * template of the `menswear` niche: suits, blazers, formal shirts, dress
 * trousers, and shoes and accessories; no niche pack).
 *
 * Photos: not generated yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/menswear-hindam/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (charcoal
 * worsted, saddle leather, shirting pearl, canvas, brass, with navy, black,
 * white and light blue cloth). Packshots are flat-lays at 3:4 on one pale
 * flannel paper (`STAGE_PAPER`), the product stage. Scenes show garments on
 * wooden hangers along a rail, folded shirt stacks and a tailor's table:
 * never people, hands, mannequins or body forms, no text, labels or logos.
 * They go to `library-media/editions/menswear-hindam/` (`editionPhoto`),
 * never shared with Zay or Tiraz. Every photo must be checked by eye before
 * upload, and uploaded without overwrite.
 * Slots: the hero is `scene-hero-wide` with `scene-hero-tall` on a phone; the
 * categories' photos are `scene-tile-1..5` in category order; the occasion
 * board's four looks are `scene-look-1..4` (`photos.features`); the banner is
 * `scene-banner` (the tailor's table, wide); the About page is `scene-story`.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the pieces, true for any formal menswear
 * shop, simple MSA. It names no fabric, size range, measurement, tailoring or
 * alteration service, delivery or return term: the cloth and sizes are the
 * seller's, on each product page. No ratings, counts or services. No copy
 * holds the theme's name («هندام»), which the Liquid checks forbid in section
 * settings. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "menswear-hindam";
/**
 * Photos made again after the check by eye (2026-12-17): the first blazers
 * came back as whole suits, the shoes with a suit, the suits filled the whole
 * frame (then came back with a shirt and tie), one look had a neck label and
 * the tall hero a grey slab. Uploads never overwrite, so these point at the
 * later file.
 */
const REMADE: Readonly<Record<string, string>> = {
  "black-lace-up-shoes": "black-lace-up-shoes-2",
  "camel-blazer": "camel-blazer-2",
  "grey-check-blazer": "grey-check-blazer-2",
  "navy-blazer": "navy-blazer-2",
  "navy-two-piece-suit": "navy-two-piece-suit-2",
  "charcoal-two-piece-suit": "charcoal-two-piece-suit-3",
  "black-evening-suit": "black-evening-suit-3",
  "scene-hero-tall": "scene-hero-tall-2",
  "scene-look-4": "scene-look-4-2",
};
const file = (name: string) => REMADE[name] ?? name;
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/** Hindam's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("بدلات وقمصان وأحذية رجالية للمناسبات", "Men's suits, shirts and shoes for the occasion")],
  hero: {
    alt: L("بدلات وجاكيتات على شمّاعات خشبية على حامل ملابس بجانب جدار بألواح خشبية داكنة", "Suits and blazers on wooden hangers along a rail by a dark panelled wall"),
    title: L("بدلات وقمصان للمناسبات", "Suits and shirts for the occasion"),
    line: L("بدلات وجاكيتات وقمصان رسمية وبناطيل وأحذية، للعمل والزفاف والعيد.", "Suits, blazers, formal shirts, trousers and shoes for work, weddings and Eid."),
    cta: L("تصفّح المجموعة", "Browse the collection"),
  },
  categories: {
    title: L("من البدلة إلى الحذاء", "From suit to shoes"),
    line: L("بدلات وجاكيتات وقمصان وبناطيل وأحذية وإكسسوارات.", "Suits, blazers, shirts, trousers, shoes and accessories."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث البدلات والقمصان في المتجر.", "The newest suits and shirts in the shop."),
    },
  },
  features: {
    eyebrow: L("حسب المناسبة", "By occasion"),
    title: L("إطلالة لكل مناسبة", "A look for every occasion"),
    line: L("اختر المناسبة، ثم القطع التي تكمل الإطلالة.", "Pick the occasion, then the pieces that complete the look."),
    items: [
      {
        title: L("الزفاف", "Wedding"),
        line: L("بدلة سهرة سوداء، قميص أبيض بأكمام مزدوجة، ربطة عنق، حذاء رسمي أسود", "Black evening suit, white double-cuff shirt, tie, black dress shoes"),
        alt: L("بدلة سوداء على شمّاعة خشبية وبجانبها قميص أبيض مطوي وربطة عنق وحذاء أسود", "A black suit on a wooden hanger beside a folded white shirt, a tie and black shoes"),
      },
      {
        title: L("العيد", "Eid"),
        line: L("جاكيت بليزر كحلي، قميص أزرق فاتح، بنطلون رسمي بيج، حزام بني", "Navy blazer, light blue shirt, beige dress trousers, brown belt"),
        alt: L("جاكيت بليزر كحلي على شمّاعة خشبية فوق قميص أزرق فاتح وبنطلون بيج مطوي", "A navy blazer on a wooden hanger over a light blue shirt and folded beige trousers"),
      },
      {
        title: L("العمل", "Office"),
        line: L("قميص رسمي أبيض، بنطلون رسمي رمادي، حزام، حذاء رسمي", "White formal shirt, grey dress trousers, belt, dress shoes"),
        alt: L("قمصان رسمية مطوية فوق بعضها بجانب بنطلون رمادي وحزام ملفوف", "A stack of folded formal shirts beside grey trousers and a rolled belt"),
      },
      {
        title: L("نهاية الأسبوع", "Weekend"),
        line: L("بنطلون رسمي فاتح، قميص بدون ربطة عنق، جاكيت بليزر بمربعات", "Light dress trousers, an open-collar shirt, a check blazer"),
        alt: L("جاكيت بليزر رمادي بمربعات على شمّاعة خشبية فوق بنطلون فاتح مطوي", "A grey check blazer on a wooden hanger over folded light trousers"),
      },
    ],
  },
  banner: {
    alt: L("طاولة خشبية عليها ربطات عنق ملفوفة وحزام وشريط قياس وطباشير وعيّنات أقمشة", "A wooden table with rolled ties, a belt, a tape measure, chalk and cloth swatches"),
    title: L("تفاصيل تكمل البدلة", "Details that finish the suit"),
    line: L("ربطات عنق وأحزمة وأحذية رسمية بألوان تناسب كل بدلة.", "Ties, belts and dress shoes in colours to go with every suit."),
    cta: L("تسوّق كل القطع", "Shop all pieces"),
  },
  newsletter: {
    title: L("جديد البدلات والقمصان", "New suits and shirts"),
    line: L("رسالة عند وصول تشكيلة جديدة إلى المتجر.", "A letter when a new range arrives in the shop."),
  },
  footer: { line: L("بدلات وجاكيتات وقمصان وأحذية رجالية للعمل والمناسبات.", "Men's suits, blazers, shirts and shoes for work and occasions.") },
  about: {
    title: L("ملابس رجالية رسمية", "Formal menswear"),
    line: L("بدلات وجاكيتات وقمصان وبناطيل وأحذية.", "Suits, blazers, shirts, trousers and shoes."),
    alt: L("طاولة خشبية عليها كتاب عيّنات أقمشة مفتوح وشريط قياس وطباشير ومقص", "A wooden table with an open cloth swatch book, a tape measure, chalk and scissors"),
    text: L(
      "نختار بدلات وجاكيتات وقمصانًا رسمية وبناطيل وأحذية وإكسسوارات للعمل والمناسبات.\nوتجد تفاصيل كل قطعة ومقاساتها في صفحتها، لتختار ما يناسبك.",
      "We choose suits, blazers, formal shirts, trousers, shoes and accessories for work and occasions.\nEach piece's page has its details and sizes, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي قطعة أو مقاس.", "Ask us about any piece or size."),
  },
  faq: {
    line: L("المقاسات والقطع والطلبات.", "Sizes, pieces and orders."),
    items: [
      { question: L("كيف أختار مقاس البدلة؟", "How do I choose my suit size?"), answer: L("اختر المقاس من صفحة المنتج، وتواصل معنا إذا احتجت إلى مساعدة.", "Choose your size on the product page, and contact us if you need help.") },
      { question: L("هل تُباع السترة والبنطلون معًا؟", "Are the jacket and trousers sold together?"), answer: L("تجد ذلك في صفحة كل بدلة.", "Each suit's page says so.") },
      { question: L("أين أجد خامة القطعة؟", "Where do I find a piece's cloth?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "occasions-cta": L("تسوّق", "Shop"),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    banner: scene("banner"),
    story: scene("story"),
    features: [scene("look-1"), scene("look-2"), scene("look-3"), scene("look-4")],
  },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, a suit, a shirt, a blazer and a shoe or accessory in each; the
 * dress trousers come last, so the category row (the 4th category) repeats
 * none of the two grids.
 */
const pieces: Piece[] = [
  ["navy-two-piece-suit", "suits", "بدلة كحلي من قطعتين", "Navy two-piece suit", 5600, "سترة بزرين وبنطلون بنفس اللون الكحلي.", "A two-button jacket with matching navy trousers."],
  ["white-formal-shirt", "shirts", "قميص رسمي أبيض", "White formal shirt", 950, "قميص أبيض بياقة كلاسيكية وأساور بزر.", "A white shirt with a classic collar and buttoned cuffs."],
  ["camel-blazer", "blazers", "جاكيت بليزر بلون الجمل", "Camel blazer", 3400, "جاكيت بليزر بزرين وجيبين بغطاء.", "A two-button blazer with two flap pockets."],
  ["black-lace-up-shoes", "shoes-accessories", "حذاء رسمي أسود برباط", "Black lace-up dress shoes", 2600, "حذاء رسمي أسود برباط ونعل رفيع.", "Black lace-up dress shoes with a slim sole."],
  ["charcoal-two-piece-suit", "suits", "بدلة رمادي فحمي من قطعتين", "Charcoal two-piece suit", 5900, "سترة بزرين وبنطلون بنفس اللون الرمادي الفحمي.", "A two-button jacket with matching charcoal trousers."],
  ["light-blue-formal-shirt", "shirts", "قميص رسمي أزرق فاتح", "Light blue formal shirt", 950, "قميص أزرق فاتح بياقة كلاسيكية.", "A light blue shirt with a classic collar."],
  ["navy-blazer", "blazers", "جاكيت بليزر كحلي", "Navy blazer", 3200, "جاكيت بليزر كحلي بأزرار معدنية.", "A navy blazer with metal buttons."],
  ["brown-dress-belt", "shoes-accessories", "حزام رسمي بني", "Brown dress belt", 650, "حزام رسمي بني بإبزيم معدني.", "A brown dress belt with a metal buckle."],
  ["black-evening-suit", "suits", "بدلة سهرة سوداء", "Black evening suit", 6400, "بدلة سوداء بياقة مدببة للسهرات والأفراح.", "A black suit with peak lapels for evenings and weddings."],
  ["white-double-cuff-shirt", "shirts", "قميص أبيض بأكمام مزدوجة", "White double-cuff shirt", 1150, "قميص أبيض بأساور مزدوجة تُغلق بأزرار أكمام.", "A white shirt with double cuffs that close with cufflinks."],
  ["grey-check-blazer", "blazers", "جاكيت بليزر رمادي بمربعات", "Grey check blazer", 3600, "جاكيت بليزر رمادي بمربعات صغيرة.", "A grey blazer in a small check."],
  ["navy-tie", "shoes-accessories", "ربطة عنق كحلي", "Navy tie", 450, "ربطة عنق كحلي سادة.", "A plain navy tie."],
  ["charcoal-dress-trousers", "trousers", "بنطلون رسمي رمادي فحمي", "Charcoal dress trousers", 1150, "بنطلون رسمي بخط مكوي في الأمام.", "Dress trousers with a pressed front crease."],
  ["beige-dress-trousers", "trousers", "بنطلون رسمي بيج", "Beige dress trousers", 1100, "بنطلون رسمي بلون بيج بخط مكوي.", "Beige dress trousers with a pressed crease."],
  ["light-grey-pleated-trousers", "trousers", "بنطلون رسمي رمادي فاتح بكسرة", "Light grey pleated trousers", 1250, "بنطلون رسمي رمادي فاتح بكسرة في الأمام.", "Light grey dress trousers with a front pleat."],
];

const catalogue = demoStore({
  name: L("هندام", "Hindam"),
  description: L("بدلات وجاكيتات وقمصان رسمية وبناطيل وأحذية رجالية.", "Men's suits, blazers, formal shirts, trousers and shoes."),
  categories: [
    ["suits", "بدلات", "Suits", scene("tile-1")],
    ["blazers", "جاكيتات بليزر", "Blazers", scene("tile-2")],
    ["shirts", "قمصان رسمية", "Formal shirts", scene("tile-3")],
    ["trousers", "بناطيل رسمية", "Dress trousers", scene("tile-4")],
    ["shoes-accessories", "أحذية وإكسسوارات", "Shoes and accessories", scene("tile-5")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === pieces[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
