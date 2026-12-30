/**
 * Sinnara's demo store and its own content (`sinnara`, an alternate template
 * of the `crochet-embroidery` niche: crochet bags, toys, blankets and wear,
 * embroidered hoops and tote bags, embroidery kits, yarn and hooks; no niche
 * pack).
 *
 * Photos: not made yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/crochet-embroidery-sinnara/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (olive, cotton
 * blush, rose dust, marigold, with honey wood and the colours of the yarn itself).
 * Packshots are 1:1 white studio squares, the piece centred and whole, shown
 * on the 3:4 white stage (`STAGE_PAPER`). They go to
 * `library-media/editions/crochet-embroidery-sinnara/` (`editionPhoto`), never
 * shared with Tawla, the niche's primary. Check each by eye before upload: no
 * people, faces, hands, fingers or any other body part, no mannequins, no
 * text, letters, labels or logos (no lettering stitched either).
 * Slots: the hero is `scene-hero` (1:1, cropped to a circle in the hoop); the
 * categories' photos are `scene-tile-1..8` (tile-5 is the hoops, the 4th category; 1:1, shown in
 * rings); the stitch board's photo is `scene-board` (4:5, yarn in a basket);
 * the story's is `scene-story` (1:1, a bag on a chair); the newsletter's is
 * `scene-newsletter` (folded blankets); the About page is `scene-about` (4:5).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the pieces, true for any crochet and
 * embroidery shop, simple MSA. It promises no custom work, lead time,
 * wrapping, delivery or return term, and holds no rating or count: the stitch
 * board's note only says to ask about colours. No copy holds the theme's name
 * («صنّارة»), which the Liquid checks forbid in section settings, so the hooks
 * are «إبر كروشيه» everywhere. No React here.
 */
import { L } from "../../../designs/_kit";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";
import { YARN_DEFAULTS } from "./sections/stitch-board";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "crochet-embroidery-sinnara";
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, slug);
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, `scene-${slot}`);

/** The stitch board's yarn names: `custom.yarn-N` (the colours are the section's own settings). */
const YARN_NAMES = Object.fromEntries(YARN_DEFAULTS.map(([ar, en], n) => [`yarn-${n + 1}`, L(ar, en)]));

/** Sinnara's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("حقائب وألعاب وبطانيات كروشيه، ولوحات وأطقم تطريز", "Crochet bags, toys and blankets, with embroidered hoops and kits")],
  hero: {
    alt: L(
      "كرات خيوط ملوّنة وإبرة كروشيه خشبية ومربع كروشيه لم يكتمل على قماش كتان",
      "Coloured balls of yarn, a wooden crochet hook and an unfinished crochet square on linen",
    ),
    title: L("حقائب وألعاب وبطانيات كروشيه", "Crochet bags, toys and blankets"),
    line: L("ومعها لوحات تطريز وأطقم وخيوط لمن يحب أن يصنع بنفسه.", "With embroidered hoops, kits and yarn for making your own."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  categories: {
    title: L("تسوّق حسب النوع", "Shop by kind"),
    line: L("من الحقائب إلى الخيوط والإبر.", "From bags to yarn and hooks."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث قطع الكروشيه والتطريز في المتجر.", "The newest crochet and embroidery in the shop."),
    },
  },
  story: {
    alt: L("حقيبة كروشيه معلّقة على ظهر كرسي خشبي", "A crochet bag hanging on the back of a wooden chair"),
    title: L("كروشيه وتطريز في مكان واحد", "Crochet and embroidery in one place"),
    text: L(
      "حقائب وألعاب وبطانيات وملابس من الكروشيه، ولوحات وحقائب مطرزة.\nوفي صفحة كل قطعة صورها ومقاسها وخامتها.",
      "Crochet bags, toys, blankets and wear, with embroidered hoops and totes.\nEach piece's page shows its photos, size and yarn.",
    ),
    cta: L("من نحن", "About us"),
  },
  newsletter: {
    title: L("جديد القطع والخيوط", "New pieces and yarn"),
    line: L("رسالة عند وصول قطع وألوان جديدة إلى المتجر.", "A letter when new pieces and colours arrive in the shop."),
  },
  footer: { line: L("حقائب وألعاب وبطانيات كروشيه، ولوحات وأطقم تطريز.", "Crochet bags, toys and blankets, with embroidered hoops and kits.") },
  about: {
    title: L("قطع الكروشيه والتطريز", "Crochet and embroidery"),
    line: L("من الحقائب إلى الخيوط والإبر.", "From bags to yarn and hooks."),
    alt: L(
      "إطار تطريز فيه زهور مطرزة على طاولة بجانب لفات خيوط تطريز ومقص صغير",
      "An embroidery hoop with stitched flowers on a table beside skeins of thread and small scissors",
    ),
    text: L(
      "نختار قطع الكروشيه والتطريز وأطقم التطريز والخيوط بألوان مختلفة.\nوتجد في صفحة كل قطعة صورها ومقاسها وخامتها، لتختار ما يناسبك.",
      "We choose crochet and embroidered pieces, embroidery kits and yarn in a range of colours.\nEach piece's page shows its photos, size and yarn, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي قطعة أو لون.", "Ask us about any piece or colour."),
  },
  faq: {
    line: L("الألوان والمقاسات والطلبات.", "Colours, sizes and orders."),
    items: [
      { question: L("هل يمكنني طلب قطعة بلون آخر؟", "Can I ask for a piece in another colour?"), answer: L("تواصل معنا واسألنا عن الألوان المتاحة لكل قطعة.", "Contact us and ask which colours each piece comes in.") },
      { question: L("هل ألوان الصور مثل ألوان الخيط تمامًا؟", "Do the colours in the photos match the yarn exactly?"), answer: L("قد تختلف الألوان قليلًا حسب إضاءة الشاشة.", "Colours can look a little different depending on your screen.") },
      { question: L("أين أجد مقاس القطعة وخامتها؟", "Where do I find a piece's size and yarn?"), answer: L("في صفحة كل قطعة، كما يكتبها المتجر.", "On each piece's page, as the shop lists them.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "board-title": L("ألوان الخيوط لدينا", "Our yarn colours"),
    "board-note": L(
      "هذه بعض ألوان الخيوط التي نعمل بها.\nاسألنا عن الألوان المتاحة لكل قطعة قبل الطلب.",
      "These are some of the yarn colours we work with.\nAsk us which colours each piece comes in before you order.",
    ),
    "board-pieces": L("تسوّق حسب القطعة", "Shop by piece"),
    "board-cta": L("اسألنا عن لون", "Ask about a colour"),
    "board-alt": L("كرات خيوط بألوان مختلفة في سلة من الخوص", "Balls of yarn in many colours in a wicker basket"),
    ...YARN_NAMES,
    "newsletter-alt": L("بطانيات كروشيه مطوية فوق بعضها على مقعد خشبي", "Folded crochet blankets stacked on a wooden bench"),
  },
  photos: {
    hero: { wide: scene("hero"), tall: scene("about") },
    story: scene("story"),
    about: scene("about"),
    custom: { board: scene("board"), newsletter: scene("newsletter") },
  },
};

type Item = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, none of them an embroidered hoop; the hoops (the 4th category)
 * come later, so the category row repeats none of the two grids.
 */
const items: Item[] = [
  ["crochet-shoulder-bag", "bags", "حقيبة كتف كروشيه", "Crochet shoulder bag", 650, "حقيبة كتف من خيط قطني بغرزة كثيفة وحزام طويل.", "A shoulder bag in cotton yarn with a dense stitch and a long strap."],
  ["crochet-bunny", "toys", "أرنب كروشيه", "Crochet bunny", 280, "لعبة أرنب محشوة من خيط قطني.", "A stuffed bunny toy in cotton yarn."],
  ["granny-square-blanket", "blankets", "بطانية مربعات كروشيه", "Granny square blanket", 1450, "بطانية من مربعات كروشيه ملوّنة موصولة ببعضها.", "A blanket of coloured crochet squares joined together."],
  ["crochet-top", "wear", "بلوزة كروشيه بدون أكمام", "Sleeveless crochet top", 520, "بلوزة كروشيه بغرزة مفرغة من خيط قطني.", "A crochet top in an open stitch, in cotton yarn."],
  ["floral-tote", "totes", "حقيبة قماش بتطريز ورود", "Floral embroidered tote", 380, "حقيبة من قماش قطني مطرزة بورود بخيوط ملوّنة.", "A cotton tote embroidered with flowers in coloured threads."],
  ["beginner-embroidery-kit", "kits", "طقم تطريز للمبتدئين", "Beginner embroidery kit", 340, "طقم فيه قماش مرسوم عليه التصميم وإطار وخيوط وإبرة.", "A kit with a printed fabric, a hoop, threads and a needle."],
  ["cotton-yarn-set", "yarn", "مجموعة خيوط قطنية", "Cotton yarn set", 260, "ست كرات من خيط قطني بألوان مختلفة.", "Six balls of cotton yarn in different colours."],
  ["crochet-market-bag", "bags", "حقيبة سوق كروشيه", "Crochet market bag", 420, "حقيبة بغرزة شبكية واسعة ومقبضين.", "A bag in a wide mesh stitch with two handles."],
  ["floral-hoop-art", "hoops", "لوحة تطريز ورود", "Floral hoop art", 450, "ورود مطرزة على قماش كتان في إطار خشبي دائري.", "Flowers stitched on linen in a round wooden hoop."],
  ["crochet-bear", "toys", "دبدوب كروشيه", "Crochet bear", 320, "دبدوب محشو من خيط ناعم بفيونكة صغيرة.", "A stuffed bear in soft yarn with a small bow."],
  ["baby-blanket", "blankets", "بطانية أطفال كروشيه", "Crochet baby blanket", 780, "بطانية صغيرة بغرزة ناعمة وحافة مموّجة.", "A small blanket in a soft stitch with a scalloped edge."],
  ["crochet-cardigan", "wear", "سترة كروشيه", "Crochet cardigan", 890, "سترة كروشيه بأزرار خشبية.", "A crochet cardigan with wooden buttons."],
  ["olive-branch-hoop", "hoops", "لوحة تطريز غصن زيتون", "Olive branch hoop art", 400, "غصن زيتون مطرز بخيوط خضراء في إطار خشبي.", "An olive branch stitched in green threads in a wooden hoop."],
  ["leaf-tote", "totes", "حقيبة قماش بتطريز أوراق", "Leaf embroidered tote", 360, "حقيبة قماش مطرزة بأوراق خضراء.", "A canvas tote embroidered with green leaves."],
  ["floral-embroidery-kit", "kits", "طقم تطريز ورود", "Floral embroidery kit", 390, "طقم لتطريز باقة ورود، فيه الخيوط والإبرة والإطار.", "A kit to stitch a bunch of flowers, with threads, needle and hoop."],
  ["crochet-hook-set", "yarn", "طقم إبر كروشيه", "Crochet hook set", 220, "إبر كروشيه بمقاسات مختلفة في حافظة قماش.", "Crochet hooks in different sizes in a fabric case."],
  ["crochet-clutch", "bags", "حقيبة يد كروشيه", "Crochet clutch", 380, "حقيبة يد صغيرة بغطاء وزر خشبي.", "A small clutch with a flap and a wooden button."],
  ["wildflower-hoop", "hoops", "لوحة تطريز زهور برية", "Wildflower hoop art", 430, "زهور برية صغيرة مطرزة بألوان هادئة في إطار خشبي.", "Small wildflowers stitched in soft colours in a wooden hoop."],
  ["crochet-elephant", "toys", "فيل كروشيه", "Crochet elephant", 300, "لعبة فيل محشوة من خيط قطني رمادي.", "A stuffed elephant toy in grey cotton yarn."],
  ["ripple-blanket", "blankets", "بطانية كروشيه مموّجة", "Ripple crochet blanket", 1250, "بطانية بغرزة مموّجة وخطوط ملوّنة.", "A blanket in a ripple stitch with coloured stripes."],
  ["crochet-bucket-hat", "wear", "قبعة كروشيه", "Crochet bucket hat", 290, "قبعة كروشيه بحافة قصيرة من خيط قطني.", "A crochet bucket hat with a short brim, in cotton yarn."],
  ["daisy-mini-tote", "totes", "حقيبة قماش صغيرة بتطريز زهرة", "Daisy mini tote", 260, "حقيبة قماش صغيرة مطرزة بزهرة بيضاء.", "A small canvas tote embroidered with a white daisy."],
  ["cross-stitch-kit", "kits", "طقم غرزة متقاطعة", "Cross-stitch kit", 310, "طقم غرزة متقاطعة بقماش مثقب ومخطط بالألوان.", "A cross-stitch kit with an even-weave fabric and a colour chart."],
  ["embroidery-floss-set", "yarn", "مجموعة خيوط تطريز", "Embroidery thread set", 180, "لفات خيوط تطريز قطنية بألوان مختلفة.", "Skeins of cotton embroidery thread in different colours."],
];

const catalogue = demoStore({
  name: L("صنّارة", "Sinnara"),
  description: L("حقائب وألعاب وبطانيات كروشيه، ولوحات وأطقم تطريز.", "Crochet bags, toys and blankets, with embroidered hoops and kits."),
  // The first three are the stitch board's links (bags, toys, blankets); the 4th is the category row's (hoops); each keeps its tile.
  categories: [
    ["bags", "حقائب كروشيه", "Crochet bags", scene("tile-1")],
    ["toys", "ألعاب كروشيه", "Crochet toys", scene("tile-2")],
    ["blankets", "بطانيات كروشيه", "Crochet blankets", scene("tile-3")],
    ["hoops", "لوحات تطريز", "Embroidered hoops", scene("tile-5")],
    ["wear", "ملابس كروشيه", "Crochet wear", scene("tile-4")],
    ["totes", "حقائب قماش مطرزة", "Embroidered totes", scene("tile-6")],
    ["kits", "أطقم تطريز", "Embroidery kits", scene("tile-7")],
    ["yarn", "خيوط وإبر كروشيه", "Yarn and hooks", scene("tile-8")],
  ],
  products: items.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === items[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
