/**
 * Tiraz's demo store and its own content (`tiraz`, an alternate template of
 * the `menswear` niche: casual shirts, polos, jackets and overshirts, and
 * trousers; no niche pack).
 *
 * Photos: generated with Codex on 2026-12-16 from the theme's own brief
 * (`.editions-inbox/16-alternates/tiraz/codex/photo-brief.md`, for
 * `docs/systems/editions-photos.md`), in the theme's palette (olive, chino
 * khaki, sage-grey chalk, graphite, with navy, white, ecru and tobacco).
 * Packshots are flat-lays at 3:4 on one stone paper (`STAGE_PAPER`), the
 * product stage. Checked by eye: no people, hands, mannequins or body-shaped
 * hangers, no text, labels or tags (the long rail was made twice: the first
 * had small printed neck labels inside three collars; the upload is the
 * second, `scene-hero-wide-2.png`). Not shared with Zay, the niche's primary:
 * uploaded to `library-media/editions/menswear-tiraz/` (`editionPhoto`).
 * Slots: the hero is `scene-hero-tall` (the rail); the categories' photos are
 * `scene-tile-1..4` in category order; the fabric section's photo is
 * `scene-story` (a white Oxford shirt laid flat, `photos.custom.fabric`); the
 * banner is `scene-banner` (the shelf of folded piles); the About page is
 * `scene-hero-wide` (the long rail).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the pieces, true for any casual menswear
 * shop, simple MSA. It names no fabric percentage, size range, measurement,
 * delivery or return term; the cloth and sizes are the seller's, on each
 * product page. No ratings, counts or services. No copy holds the theme's
 * name («طراز»), which the Liquid checks forbid in section settings.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "menswear-tiraz";
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, slug);
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, `scene-${slot}`);

/** Tiraz's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("قمصان وبولو وجاكيتات وبناطيل", "Shirts, polos, jackets and trousers")],
  hero: {
    alt: L("قمصان وجاكيتات على شمّاعات خشبية على حامل ملابس أسود", "Shirts and jackets on wooden hangers along a black clothes rail"),
    title: L("قمصان وبولو وجاكيتات", "Shirts, polos and jackets"),
    line: L("ملابس رجالية يومية من القطن والكتان والتريكو.", "Everyday menswear in cotton, linen and knit."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  categories: {
    title: L("تسوّق حسب القطعة", "Shop by piece"),
    line: L("قمصان وبولو وجاكيتات وبناطيل.", "Shirts, polos, jackets and trousers."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القمصان والجاكيتات في المتجر.", "The newest shirts and jackets in the shop."),
    },
  },
  features: {
    eyebrow: L("عن قرب", "Up close"),
    title: L("الخامة والقصّة", "Cloth and cut"),
    line: L("انظر إلى تفاصيل القطعة قبل أن تختار.", "A closer look at the details before you choose."),
    items: [
      { title: L("الياقة", "The collar"), line: L("ياقة بأزرار أو ياقة مفتوحة، كما تظهر في صور كل منتج.", "Button-down or open, as each product's photos show.") },
      { title: L("الأزرار", "The buttons"), line: L("صف أزرار على طول الواجهة.", "One row of buttons down the front.") },
      { title: L("الكُمّ", "The cuff"), line: L("كمّ طويل يُغلق بزر، أو كمّ قصير لقمصان الصيف.", "A long sleeve that buttons at the cuff, or a short one for summer shirts.") },
      { title: L("الخامة", "The cloth"), line: L("قطن أو كتان أو تريكو، كما في صفحة كل قطعة.", "Cotton, linen or knit, as each piece's page says.") },
    ],
  },
  banner: {
    alt: L("رف خشبي طويل عليه قمصان وبولو مطوية بألوان زيتي وكاكي وأبيض وكحلي", "A long wooden shelf of folded shirts and polos in olive, khaki, white and navy"),
    title: L("قطع تتناسق معًا", "Pieces that go together"),
    line: L("اختر القميص، ثم البنطلون والجاكيت المناسبين له.", "Pick a shirt, then the trousers and jacket to go with it."),
    cta: L("تسوّق كل القطع", "Shop all pieces"),
  },
  story: {
    alt: L("قميص أكسفورد أبيض مفرود على قماش كتان بلون الكاكي", "A white Oxford shirt laid flat on khaki linen"),
  },
  newsletter: {
    title: L("جديد القمصان والجاكيتات", "New shirts and jackets"),
    line: L("رسالة عند وصول قطع جديدة إلى المتجر.", "A letter when new pieces arrive in the shop."),
  },
  footer: { line: L("قمصان وبولو وجاكيتات وبناطيل رجالية.", "Men's shirts, polos, jackets and trousers.") },
  about: {
    title: L("ملابس رجالية يومية", "Everyday menswear"),
    line: L("قمصان وبولو وجاكيتات وبناطيل.", "Shirts, polos, jackets and trousers."),
    alt: L("حامل ملابس أسود طويل عليه قمصان وجاكيتات على شمّاعات خشبية بجانب جدار رمادي", "A long black rail of shirts and jackets on wooden hangers by a grey wall"),
    text: L(
      "نختار قمصانًا وبولو وجاكيتات وبناطيل للاستخدام اليومي، من القطن والكتان والتريكو.\nوتجد تفاصيل كل قطعة في صفحتها، لتختار ما يناسبك.",
      "We choose shirts, polos, jackets and trousers for every day, in cotton, linen and knit.\nEach piece's page has its details, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي قطعة أو مقاس.", "Ask us about any piece or size."),
  },
  faq: {
    line: L("المقاسات والقصّات والطلبات.", "Sizes, cuts and orders."),
    items: [
      { question: L("كيف أختار المقاس؟", "How do I choose my size?"), answer: L("اختر المقاس من صفحة المنتج، وتواصل معنا إذا احتجت إلى مساعدة.", "Choose your size on the product page, and contact us if you need help.") },
      { question: L("ما الفرق بين القصّات؟", "What is the difference between the cuts?"), answer: L("القصّة الضيّقة أقرب في المقاس، والعادية متوازنة، والواسعة أوسع قليلًا.", "A slim cut fits closer, a regular cut is balanced and a relaxed cut is a little wider.") },
      { question: L("أين أجد خامة القطعة؟", "Where do I find a piece's cloth?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "fit-title": L("اختر القصّة", "Choose your cut"),
    "fit-1-title": L("قصّة ضيّقة", "Slim"),
    "fit-1-line": L("خطوط مستقيمة ومقاس أقرب.", "Straight lines and a closer fit."),
    "fit-2-title": L("قصّة عادية", "Regular"),
    "fit-2-line": L("مساحة متوازنة للاستخدام اليومي.", "Balanced room for every day."),
    "fit-3-title": L("قصّة واسعة", "Relaxed"),
    "fit-3-line": L("أوسع قليلًا وأسهل في الحركة.", "A little wider and easy to move in."),
    "fit-note": L("اختر القصّة، ثم المقاس من صفحة المنتج.", "Pick the cut, then your size on the product page."),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    story: scene("story"),
    banner: scene("banner"),
    about: scene("hero-wide"),
    custom: { fabric: scene("story") },
  },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, all shirts, polos and jackets; the trousers come last, so the
 * category row (the 4th category) repeats none of the two grids.
 */
const pieces: Piece[] = [
  ["chambray-shirt", "shirts", "قميص شامبري أزرق فاتح", "Light blue chambray shirt", 790, "قميص قطن شامبري بأكمام طويلة وياقة بأزرار.", "A cotton chambray shirt with long sleeves and a button-down collar."],
  ["white-pique-polo", "polos", "بولو بيكيه أبيض", "White piqué polo", 520, "بولو قطن بيكيه أبيض بنصف كم وزرين.", "A white cotton piqué polo with short sleeves and two buttons."],
  ["olive-cotton-overshirt", "jackets", "قميص ثقيل زيتي", "Olive cotton overshirt", 1350, "قميص قطن ثقيل زيتي بجيبين على الصدر.", "A heavy olive cotton overshirt with two chest pockets."],
  ["ecru-linen-camp-shirt", "shirts", "قميص كتان بنصف كم", "Ecru linen camp shirt", 890, "قميص كتان بلون عاجي بنصف كم وياقة مفتوحة.", "An ecru linen shirt with short sleeves and an open collar."],
  ["sage-knit-polo", "polos", "بولو تريكو أخضر فاتح", "Sage knit polo", 650, "بولو تريكو ناعم بلون أخضر فاتح وياقة مضلعة.", "A fine-knit polo in sage with a ribbed collar."],
  ["stone-harrington-jacket", "jackets", "جاكيت قطن بسوستة بيج", "Stone zip jacket", 1750, "جاكيت قطن بيج بسوستة وياقة قصيرة وأطراف مضلعة.", "A stone cotton zip jacket with a short collar and ribbed cuffs and hem."],
  ["khaki-check-shirt", "shirts", "قميص كاروهات كاكي", "Khaki check shirt", 750, "قميص بأكمام طويلة بمربعات صغيرة كاكي وزيتي.", "A long-sleeve shirt in a small khaki and olive check."],
  ["navy-zip-polo", "polos", "بولو كحلي بكم طويل وسوستة", "Navy zip polo", 690, "بولو قطن كحلي بأكمام طويلة وسوستة قصيرة عند الرقبة.", "A navy cotton polo with long sleeves and a short zip at the neck."],
  ["brown-corduroy-jacket", "jackets", "جاكيت قطيفة مضلعة بني", "Brown corduroy jacket", 1950, "جاكيت قطيفة مضلعة بني بأزرار وجيبين على الصدر.", "A tobacco-brown corduroy jacket with buttons and two chest pockets."],
  ["sand-chinos", "trousers", "بنطلون تشينو رملي", "Sand chinos", 850, "بنطلون تشينو قطن بلون رملي.", "Cotton chinos in sand."],
  ["olive-chinos", "trousers", "بنطلون تشينو زيتي", "Olive chinos", 850, "بنطلون تشينو قطن بلون زيتي.", "Cotton chinos in olive."],
  ["charcoal-pleated-trousers", "trousers", "بنطلون واسع بكسرات رمادي غامق", "Charcoal pleated trousers", 950, "بنطلون بقصّة واسعة وكسرتين في الأمام بلون رمادي غامق.", "Relaxed trousers with two front pleats in charcoal."],
];

const catalogue = demoStore({
  name: L("طراز", "Tiraz"),
  description: L("قمصان وبولو وجاكيتات وبناطيل رجالية.", "Men's shirts, polos, jackets and trousers."),
  categories: [
    ["shirts", "قمصان", "Shirts", scene("tile-1")],
    ["polos", "بولو", "Polos", scene("tile-2")],
    ["jackets", "جاكيتات وقمصان ثقيلة", "Jackets and overshirts", scene("tile-3")],
    ["trousers", "بناطيل", "Trousers", scene("tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === pieces[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
