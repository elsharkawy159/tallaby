/**
 * Mahd's demo store and its own content (`mahd`, the second alternate template
 * of the `kidswear` niche: baby and toddler clothes, bodysuits, rompers and
 * sleepsuits, knitted sets, swaddles and muslins, soft shoes and newborn gift
 * sets; no niche pack).
 *
 * Photos: not generated yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/kidswear-mahd/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (milk linen,
 * oat, heather, night ink, birch, with white, lilac, sage, grey and honey
 * garments). Packshots are 4:5 portraits of ONE garment on one pale linen
 * (`STAGE_LINEN`), the product stage, the garment whole and centred
 * with even margins (shown whole, contain). Scenes show a calm
 * nursery: tiny garments folded on a wooden dresser, on small wooden hangers
 * on a peg rail, muslins in a wicker basket, soft daylight. Never babies,
 * children, people, hands, mannequins or body forms; no labels, logos or
 * lettering. They go to `library-media/editions/kidswear-mahd/`
 * (`editionPhoto`), never shared with Fashion warm or Burum. Every photo must
 * be checked by eye before upload, and uploaded without overwrite.
 * Slots: the hero is `scene-hero-wide` with `scene-hero-tall` on a phone; the
 * categories' photos are `scene-tile-1..6` in category order; the first list's
 * photo is `scene-list` (`photos.custom.list`); the banner is `scene-rail`
 * (`photos.banner`); the About page is `scene-about` (`photos.story`).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the garments, true for any baby clothes
 * shop, simple MSA. It names no fabric, age range, size range, safety or
 * material claim, certification, delivery or return term, no rating or count.
 * No copy holds the theme's name («مهد»), which the Liquid checks forbid in
 * section settings. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "kidswear-mahd";
/**
 * Photos made again after the check by eye (2026-12-18): the first category
 * tile came with a white circle baked into the picture (the templates add
 * their own shapes). Uploads never overwrite, so it uses the `-2` file.
 */
const REMADE: Readonly<Record<string, string>> = {
  "scene-tile-1": "scene-tile-1-2",
};
const file = (name: string) => REMADE[name] ?? name;
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/** Mahd's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("ملابس أولى للمواليد والرضّع", "First clothes for newborns and babies")],
  hero: {
    alt: L("ملابس رضّع صغيرة مطوية فوق درج خشبي في غرفة بضوء النهار", "Tiny baby clothes folded on a wooden dresser in a room in daylight"),
    title: L("بدلات وأفرولات وأطقم تريكو", "Bodysuits, rompers and knitted sets"),
    line: L("ملابس للمواليد والرضّع، مع الأقمطة والموسلين والأحذية اللينة وأطقم الهدايا.", "Clothes for newborns and babies, with swaddles, muslins, soft shoes and gift sets."),
    cta: L("تسوّق الملابس", "Shop the clothes"),
  },
  categories: {
    title: L("تسوّق حسب النوع", "Shop by kind"),
    line: L("بدلات وأفرولات وتريكو وأقمطة وأحذية وأطقم هدايا.", "Bodysuits, rompers, knits, swaddles, shoes and gift sets."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القطع في المتجر.", "The newest pieces in the shop."),
    },
  },
  features: {
    title: L("القطع الأولى للمولود", "A newborn's first pieces"),
    line: L("قائمة قصيرة بالقطع الأولى، وكل سطر يفتح قسمه.", "A short list of first pieces; each row opens its kind."),
    items: [
      { title: L("بدلات بأزرار كبس", "Snap bodysuits"), line: L("بنصف كم وكم طويل", "Short and long sleeves") },
      { title: L("منامات بقدمين", "Footed sleepsuits"), line: L("بأكمام طويلة وأزرار في الأمام", "Long sleeves, snaps down the front") },
      { title: L("كارديجان وطقم تريكو", "A cardigan and a knitted set"), line: L("بأزرار وخصر مطاط", "Buttons and an elastic waist") },
      { title: L("قماط ومناديل موسلين", "A swaddle and muslin squares"), line: L("مربعة بحواف مخيطة", "Square, with stitched edges") },
    ],
  },
  banner: {
    title: L("قطع صغيرة لكل يوم", "Little pieces for every day"),
    line: L("بدلات وأفرولات وأطقم تريكو بألوان هادئة.", "Bodysuits, rompers and knitted sets in quiet colours."),
    cta: L("تصفّح كل القطع", "Browse all pieces"),
    alt: L("ملابس رضّع على شمّاعات خشبية صغيرة معلّقة على علّاقة بأوتاد خشبية", "Baby clothes on small wooden hangers along a wooden peg rail"),
  },
  newsletter: {
    title: L("جديد المتجر على بريدك", "Shop news by email"),
    line: L("رسالة عند وصول قطع جديدة إلى المتجر.", "A message when new pieces arrive in the shop."),
  },
  footer: { line: L("ملابس للمواليد والرضّع: بدلات وأفرولات وتريكو وأقمطة وأحذية.", "Clothes for newborns and babies: bodysuits, rompers, knits, swaddles and shoes.") },
  about: {
    title: L("ملابس أولى للصغار", "First clothes for little ones"),
    line: L("بدلات وأفرولات وأطقم تريكو وأقمطة وأحذية وأطقم هدايا.", "Bodysuits, rompers, knitted sets, swaddles, shoes and gift sets."),
    alt: L("درج خشبي عليه ملابس رضّع مطوية وسلة مناديل موسلين بضوء النهار", "A wooden dresser with folded baby clothes and a basket of muslins in daylight"),
    text: L(
      "نختار ملابس المواليد والرضّع: بدلات قطعة واحدة وأفرولات ومنامات وأطقم تريكو وأقمطة وأحذية لينة وأطقم هدايا.\nوتجد في صفحة كل قطعة تفاصيلها ومقاساتها وطريقة العناية بها.",
      "We choose clothes for newborns and babies: bodysuits, rompers, sleepsuits, knitted sets, swaddles, soft shoes and gift sets.\nEach piece's page has its details, sizes and care.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي قطعة أو مقاس.", "Ask us about any piece or size."),
  },
  faq: {
    line: L("المقاسات والعناية والطلبات.", "Sizes, care and orders."),
    items: [
      { question: L("كيف أختار المقاس المناسب؟", "How do I choose the right size?"), answer: L("تجد المقاسات المتاحة في صفحة كل قطعة، وتواصل معنا إذا احتجت إلى مساعدة.", "Each piece's page lists its sizes, and you can contact us if you need help.") },
      { question: L("أين أجد خامة القطعة؟", "Where do I find a piece's fabric?"), answer: L("في صفحة كل قطعة.", "On each piece's page.") },
      { question: L("كيف أعتني بالملابس؟", "How do I care for the clothes?"), answer: L("تجد طريقة الغسيل والعناية في صفحة كل قطعة.", "Each piece's page sets out how to wash and care for it.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "list-5-title": L("حذاء أول لين", "Soft first shoes"),
    "list-5-note": L("بنعل من القماش", "With a cloth sole"),
    "list-6-title": L("طقم هدية للمولود", "A newborn gift set"),
    "list-6-note": L("قطع منسّقة بلون واحد", "Matching pieces in one colour"),
    "list-cta": L("تسوّق", "Shop"),
    "list-button": L("كل القطع", "All pieces"),
    "list-alt": L("مناديل موسلين مطوية في سلة من الخوص بجانب درج خشبي", "Folded muslin squares in a wicker basket beside a wooden dresser"),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    banner: scene("rail"),
    story: scene("about"),
    custom: { list: scene("list") },
  },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four (a bodysuit, a romper, a
 * knitted set and a gift set) and the library grid the next four; the swaddles
 * come last, so the category row (the 4th category) repeats none of the grids.
 */
const pieces: Piece[] = [
  ["white-short-sleeve-bodysuit", "bodysuits", "بدلة قطعة واحدة بيضاء بنصف كم", "White short-sleeve bodysuit", 290, "بدلة قطعة واحدة بنصف كم وياقة مستديرة وأزرار كبس.", "A short-sleeve bodysuit with a round neck and snap buttons."],
  ["lilac-footed-sleepsuit", "rompers", "منامة ليلكي بقدمين", "Lilac footed sleepsuit", 420, "منامة بأكمام طويلة وقدمين مغلقتين وأزرار كبس في الأمام.", "A long-sleeve sleepsuit with closed feet and snaps down the front."],
  ["oat-knit-cardigan-set", "knits", "طقم تريكو بيج من كارديجان وبنطلون", "Oat knitted cardigan set", 650, "كارديجان تريكو بأزرار وبنطلون بخصر مطاط بنفس اللون.", "A buttoned knitted cardigan and matching trousers with an elastic waist."],
  ["white-newborn-gift-set", "gifts", "طقم هدايا للمولود باللون الأبيض", "White newborn gift set", 890, "طقم من بدلة قطعة واحدة ومنامة وقبعة وقماط بلون أبيض.", "A white set of a bodysuit, a sleepsuit, a bonnet and a swaddle."],
  ["grey-soft-booties", "shoes", "حذاء رضيع رمادي لين", "Grey soft baby shoes", 280, "حذاء لين للرضيع بنعل من القماش وشريط لاصق.", "A soft baby shoe with a cloth sole and a hook-and-loop strap."],
  ["sage-long-sleeve-bodysuit", "bodysuits", "بدلة قطعة واحدة خضراء فاتحة بكم طويل", "Sage long-sleeve bodysuit", 320, "بدلة قطعة واحدة بكم طويل وياقة مستديرة وأزرار كبس.", "A long-sleeve bodysuit with a round neck and snap buttons."],
  ["oat-button-romper", "rompers", "أفرول بيج بأزرار", "Oat button romper", 450, "أفرول بأكمام قصيرة وأزرار في الأمام وأرجل قصيرة.", "A short-sleeve romper with buttons down the front and short legs."],
  ["lilac-knit-jumper-set", "knits", "طقم تريكو ليلكي من بلوزة وبنطلون", "Lilac knitted jumper set", 620, "بلوزة تريكو بياقة مستديرة وبنطلون بخصر مطاط بنفس اللون.", "A round-neck knitted jumper and matching trousers with an elastic waist."],
  ["sage-newborn-gift-set", "gifts", "طقم هدايا للمولود باللون الأخضر الفاتح", "Sage newborn gift set", 940, "طقم من بدلتين قطعة واحدة وحذاء تريكو ومنديل موسلين.", "A set of two bodysuits, knitted shoes and a muslin square."],
  ["oat-knit-booties", "shoes", "حذاء رضيع تريكو بيج", "Oat knitted baby shoes", 260, "حذاء تريكو للرضيع بطيّة عند الحافة العليا.", "A knitted baby shoe with a folded top edge."],
  ["grey-side-snap-bodysuit", "bodysuits", "بدلة قطعة واحدة رمادية بفتحة جانبية", "Grey side-snap bodysuit", 310, "بدلة قطعة واحدة بفتحة جانبية وأزرار كبس على الجانب.", "A bodysuit that opens at the side, with snaps along it."],
  ["white-striped-sleepsuit", "rompers", "منامة بيضاء بخطوط ليلكي", "White striped sleepsuit", 430, "منامة بأكمام طويلة وخطوط ليلكي رفيعة وأزرار كبس.", "A long-sleeve sleepsuit with fine lilac stripes and snap buttons."],
  ["honey-knit-cardigan-bonnet", "knits", "طقم تريكو عسلي من سترة وقبعة", "Honey knitted cardigan and bonnet", 590, "سترة تريكو بأزرار وقبعة صغيرة بنفس اللون.", "A buttoned knitted cardigan and a small matching bonnet."],
  ["lilac-newborn-gift-set", "gifts", "طقم هدايا للمولود باللون الليلكي", "Lilac newborn gift set", 960, "طقم من منامة وبطانية قماط وقبعة تريكو بلون ليلكي.", "A lilac set of a sleepsuit, a swaddle blanket and a knitted bonnet."],
  ["white-lace-up-baby-shoes", "shoes", "حذاء رضيع أبيض برباط", "White lace-up baby shoes", 300, "حذاء لين للرضيع برباط ونعل من القماش.", "A soft lace-up baby shoe with a cloth sole."],
  ["white-muslin-swaddle", "swaddles", "قماط موسلين أبيض", "White muslin swaddle", 260, "قماط مربع واسع بحافة مخيطة.", "A large square swaddle with a stitched edge."],
  ["sage-muslin-squares", "swaddles", "مناديل موسلين خضراء فاتحة، ٣ قطع", "Sage muslin squares, set of 3", 240, "ثلاثة مناديل موسلين مربعة بحواف مخيطة.", "Three square muslins with stitched edges."],
  ["lilac-swaddle-blanket", "swaddles", "بطانية قماط ليلكي", "Lilac swaddle blanket", 340, "بطانية قماط مربعة بحافة مخيطة.", "A square swaddle blanket with a stitched edge."],
];

const catalogue = demoStore({
  name: L("مهد", "Mahd"),
  description: L("ملابس للمواليد والرضّع: بدلات وأفرولات وتريكو وأقمطة وأحذية وأطقم هدايا.", "Clothes for newborns and babies: bodysuits, rompers, knits, swaddles, shoes and gift sets."),
  categories: [
    ["bodysuits", "بدلات قطعة واحدة", "Bodysuits", scene("tile-1")],
    ["rompers", "أفرولات ومنامات", "Rompers and sleepsuits", scene("tile-2")],
    ["knits", "أطقم تريكو", "Knitted sets", scene("tile-3")],
    ["swaddles", "أقمطة وموسلين", "Swaddles and muslins", scene("tile-4")],
    ["shoes", "أحذية للرضّع", "Baby shoes", scene("tile-5")],
    ["gifts", "أطقم هدايا للمواليد", "Newborn gift sets", scene("tile-6")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === pieces[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
