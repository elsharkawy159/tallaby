/**
 * Buqja's demo store and its own content (`buqja`, an alternate template of
 * the `handmade-gifts` niche: gift boxes and hampers, name pieces, wood and
 * macramé decor, candles, resin pieces and keychains, and painted mugs; no
 * niche pack).
 *
 * Photos: not made yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/handmade-gifts-buqja/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), on the theme's wrapping table (kraft
 * paper, twine, plum ribbon, tissue, a half-open box, the maker's tools).
 * Packshots are white 1:1 on one seamless white paper, shown whole on the 4:5
 * stage (`STAGE_PAPER`, contain). They go to
 * `library-media/editions/handmade-gifts-buqja/` (`editionPhoto`), never
 * shared with Sabat, the niche's primary. Check each by eye before upload: no
 * people, hands or other body parts, no text, names, labels or logos (a name
 * piece is shown blank: a plain plate or tag).
 * Slots: the hero is `scene-hero-wide` (the half-open box on the table); the
 * categories' photos are `scene-tile-1..6` in category order; the occasion
 * board's five photos are `scene-occasion-1..5` (birthday, wedding, new
 * baby, Eid, thank-you); the banner is `scene-banner` (the worktable); the
 * About page is `scene-about`.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the pieces, true for any handmade gifts
 * shop, simple MSA. It promises no wrapping, gift note, personalisation,
 * delivery or return term, and holds no rating, count or year. No copy holds
 * the theme's name («بُقجة»), which the Liquid checks forbid in section
 * settings. No React here.
 */
import { L } from "../../../designs/_kit";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "handmade-gifts-buqja";
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, slug);
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, `scene-${slot}`);

/** Buqja's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("صناديق هدايا وشموع وقطع بالأسماء", "Gift boxes, candles and name pieces")],
  hero: {
    alt: L(
      "صندوق هدية من ورق الكرافت نصف مفتوح فيه ورق شفاف وشمعة، وحوله خيط وشريط بنفسجي داكن على طاولة خشب",
      "A half-open kraft gift box with tissue paper and a candle, with twine and a deep plum ribbon on a wooden table",
    ),
    title: L("هدايا يدوية لكل مناسبة", "Handmade gifts for every occasion"),
    line: L("صناديق هدايا وقطع بالأسماء وشموع وديكور من الخشب والمكرميه.", "Gift boxes, name pieces, candles, and wood and macramé decor."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  categories: {
    title: L("تسوّق حسب النوع", "Shop by kind"),
    line: L("صناديق وأسماء وديكور وشموع وريزن وأكواب.", "Boxes, names, decor, candles, resin and mugs."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القطع اليدوية في المتجر.", "The newest handmade pieces in the shop."),
    },
  },
  banner: {
    eyebrow: L("من طاولة العمل", "From the worktable"),
    alt: L(
      "طاولة عمل خشبية عليها لفّة ورق كرافت وبكرة خيط ومقص وشرائط وقوالب شمع",
      "A wooden worktable with a roll of kraft paper, a spool of twine, scissors, ribbons and candle moulds",
    ),
    title: L("خشب ومكرميه وريزن وشمع", "Wood, macramé, resin and wax"),
    line: L("خامات مختلفة في كل قسم، ولكل قطعة صفحة بتفاصيلها.", "Different materials in every category, and every piece has a page with its details."),
    cta: L("كل المنتجات", "All products"),
  },
  newsletter: {
    title: L("جديد القطع اليدوية", "New handmade pieces"),
    line: L("رسالة عند وصول قطع جديدة إلى المتجر.", "A letter when new pieces arrive in the shop."),
  },
  footer: { line: L("صناديق هدايا وقطع بالأسماء وشموع وديكور يدوي.", "Gift boxes, name pieces, candles and handmade decor.") },
  about: {
    title: L("قطع يدوية للهدايا", "Handmade pieces for gifts"),
    line: L("من صناديق الهدايا إلى الأكواب المرسومة.", "From gift boxes to painted mugs."),
    alt: L(
      "رف خشبي عليه صناديق كرافت مربوطة بخيط، وشموع في برطمانات، ومعلّقة مكرميه",
      "A wooden shelf with kraft boxes tied with twine, candles in jars and a macramé hanging",
    ),
    text: L(
      "نقدّم قطعًا يدوية للهدايا: صناديق وشموع وديكور من الخشب والمكرميه وقطعًا بالأسماء.\nوتجد في صفحة كل قطعة خاماتها ومقاسها، لتختار ما يناسب المناسبة.",
      "We offer handmade pieces for gifts: boxes, candles, wood and macramé decor, and name pieces.\nEach piece's page lists its materials and size, so you can choose what suits the occasion.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي قطعة.", "Ask us about any piece."),
  },
  faq: {
    line: L("القطع والمقاسات والطلبات.", "Pieces, sizes and orders."),
    items: [
      { question: L("هل يمكن كتابة اسم على القطعة؟", "Can a piece carry a name?"), answer: L("تجد في صفحة كل قطعة إن كانت تُكتب بالاسم، وتواصل معنا لأي سؤال.", "Each piece's page says whether it can carry a name. Contact us with any question.") },
      { question: L("هل تختلف القطعة اليدوية عن صورتها؟", "Does a handmade piece differ from its photo?"), answer: L("قد تختلف كل قطعة يدوية قليلًا في اللون أو الشكل، وتجد تفاصيلها في صفحتها.", "Each handmade piece may differ a little in colour or shape. Its page has the details.") },
      { question: L("أين أجد مقاس القطعة وخاماتها؟", "Where do I find a piece's size and materials?"), answer: L("في صفحة كل قطعة.", "On each piece's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع قطعة؟", "Can I return a piece?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "hero-tag-kicker": L("مصنوعة باليد", "Made by hand"),
    "hero-tag-title": L("قطعة بقطعة", "Piece by piece"),
    "occasions-eyebrow": L("المناسبات", "Occasions"),
    "occasions-title": L("اختر الهدية حسب المناسبة", "Choose a gift by occasion"),
    "occasions-line": L("من أعياد الميلاد إلى العيد.", "From birthdays to Eid."),
    "occasions-cta": L("تسوّق", "Shop"),
    "occasion-1": L("عيد ميلاد", "Birthday"),
    "occasion-2": L("زفاف", "Wedding"),
    "occasion-3": L("مولود جديد", "New baby"),
    "occasion-4": L("العيد", "Eid"),
    "occasion-5": L("شكر وتقدير", "Thank you"),
  },
  photos: {
    hero: { wide: scene("hero-wide") },
    banner: scene("banner"),
    about: scene("about"),
    story: scene("about"),
    custom: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`occasion-${n}`, scene(`occasion-${n}`)])),
  },
};

type Item = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, none of them a candle; the candles come later, so the category
 * row (the 4th category) repeats none of the two grids.
 */
const items: Item[] = [
  ["birthday-gift-box", "gift-boxes", "صندوق هدية لعيد الميلاد", "Birthday gift box", 650, "صندوق من الكرافت فيه شمعة وكوب وبطاقة فارغة.", "A kraft box with a candle, a mug and a blank card."],
  ["wooden-name-plate", "name-pieces", "لوحة اسم من الخشب", "Wooden name plate", 380, "لوحة من خشب الزان بحواف مستديرة.", "A beech wood plate with rounded edges."],
  ["macrame-wall-hanging", "decor", "معلّقة حائط مكرميه", "Macramé wall hanging", 560, "معلّقة من خيط القطن على عود خشبي.", "A cotton cord hanging on a wooden dowel."],
  ["floral-painted-mug", "mugs", "كوب مرسوم بالزهور", "Floral painted mug", 220, "كوب من الخزف مرسوم عليه زهور باليد.", "A ceramic mug with hand-painted flowers."],
  ["resin-keychain", "resin", "ميدالية ريزن بالزهور المجففة", "Dried flower resin keychain", 120, "ميدالية من الريزن الشفاف فيها زهور مجففة.", "A clear resin keychain with dried flowers."],
  ["wicker-hamper", "gift-boxes", "سلة هدايا من الخوص", "Wicker gift hamper", 980, "سلة من الخوص بمقبض، فيها ورق شفاف.", "A wicker basket with a handle, lined with tissue."],
  ["baby-name-frame", "name-pieces", "إطار اسم للمواليد", "Baby name frame", 450, "إطار خشبي أبيض بلوح فارغ للاسم.", "A white wooden frame with a blank panel for the name."],
  ["macrame-plant-hanger", "decor", "حامل نبات مكرميه", "Macramé plant hanger", 290, "حامل أصيص من خيط القطن بحلقة خشبية.", "A cotton cord pot hanger with a wooden ring."],
  ["pillar-candle", "candles", "شمعة عمودية", "Pillar candle", 180, "شمعة عمودية بلون العاج.", "An ivory pillar candle."],
  ["resin-coasters", "resin", "طقم قواعد أكواب ريزن", "Resin coaster set", 340, "أربع قواعد أكواب من الريزن بحواف ذهبية.", "Four resin coasters with gold edges."],
  ["small-gift-box", "gift-boxes", "صندوق هدية صغير", "Small gift box", 420, "صندوق صغير من الكرافت بغطاء.", "A small lidded kraft box."],
  ["acrylic-name-sign", "name-pieces", "لافتة اسم من الأكريليك", "Acrylic name sign", 520, "لافتة شفافة من الأكريليك على قاعدة خشبية.", "A clear acrylic sign on a wooden stand."],
  ["wooden-tray", "decor", "صينية خشب صغيرة", "Small wooden tray", 340, "صينية من خشب الزان بمقبضين.", "A beech wood tray with two handles."],
  ["candle-tin", "candles", "شمعة في علبة معدنية", "Candle in a tin", 150, "شمعة صغيرة في علبة معدنية بغطاء.", "A small candle in a lidded tin."],
  ["resin-tray", "resin", "صينية ريزن", "Resin tray", 480, "صينية من الريزن بلون البحر ومقبضين.", "A sea-coloured resin tray with two handles."],
  ["soy-candle-jar", "candles", "شمعة في برطمان زجاجي", "Candle in a glass jar", 260, "شمعة في برطمان زجاجي بغطاء خشبي.", "A candle in a glass jar with a wooden lid."],
  ["dotted-painted-mug", "mugs", "كوب منقّط مرسوم باليد", "Hand-painted dotted mug", 200, "كوب من الخزف بنقاط مرسومة باليد.", "A ceramic mug with hand-painted dots."],
  ["painted-mug-pair", "mugs", "طقم كوبين مرسومين", "Painted mug pair", 390, "كوبان من الخزف برسوم متناسقة.", "Two ceramic mugs with matching designs."],
];

const catalogue = demoStore({
  name: L("بُقجة", "Buqja"),
  description: L("صناديق هدايا وقطع بالأسماء وشموع وديكور يدوي.", "Gift boxes, name pieces, candles and handmade decor."),
  categories: [
    ["gift-boxes", "صناديق هدايا", "Gift boxes", scene("tile-1")],
    ["name-pieces", "قطع بالأسماء", "Name pieces", scene("tile-2")],
    ["decor", "ديكور خشب ومكرميه", "Wood and macramé decor", scene("tile-3")],
    ["candles", "شموع", "Candles", scene("tile-4")],
    ["resin", "ريزن وميداليات", "Resin and keychains", scene("tile-5")],
    ["mugs", "أكواب مرسومة باليد", "Hand-painted mugs", scene("tile-6")],
  ],
  products: items.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === items[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
