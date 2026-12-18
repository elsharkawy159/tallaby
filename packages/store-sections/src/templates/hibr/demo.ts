/**
 * Hibr's demo store and its own content (`hibr`, the second alternate
 * template of the `tshirts` niche: printed T-shirts, long-sleeve tees,
 * hoodies, sweatshirts and tote bags from a graphic-tee brand; no niche pack).
 *
 * Photos: not generated yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/tshirts-hibr/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (print red,
 * press black, newsprint, proof grey, print yellow, with white, black, grey
 * and natural cloth). Packshots are square flat-lays on one pale paper
 * (`STAGE_PAPER`), the product stage; every print is an abstract shape or
 * pattern. Scenes show a print studio: tees pegged on a drying line, ink
 * trays and squeegees on a print table, folded stacks by colour, a hoodie on
 * a hanger against a raw wall. Never people, hands, mannequins or body forms;
 * no text, lettering, readable prints, labels or logos. They go to
 * `library-media/editions/tshirts-hibr/` (`editionPhoto`), never shared with
 * Streetwear or Sibgha. Every photo must be checked by eye before upload, and
 * uploaded without overwrite.
 * Slots: the hero is `scene-hero-wide` with `scene-hero-tall` on a phone; the
 * categories' photos are `scene-tile-1..5` (tees, long-sleeve tees, hoodies,
 * sweatshirts, tote bags; each keeps its own, though the tote bags come 4th in
 * the category order, so the category row can show them); the drop line's
 * wide photo is `scene-line` (`photos.banner`); the gallery's four prints are
 * `scene-studio-1..4` (`photos.lookbook`); the About page is `scene-story`.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the printed pieces, true for any graphic-tee
 * shop, simple MSA. It names no fabric, print method, size range, delivery or
 * return term, no edition size and no scarcity: the cloth and sizes are the
 * seller's, on each product page. No ratings, counts or services. No copy
 * holds the theme's name («حبر»), which the Liquid checks forbid in section
 * settings. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "tshirts-hibr";
/**
 * Photos made again after the check by eye (2026-12-18): the first packshots
 * filled the whole frame on slightly different papers, and most scenes had
 * neck labels, letter-like prints or cluttered tables. Uploads never
 * overwrite, so everything remade uses its `-2` (or `-3`) file.
 */
const REMADE: Readonly<Record<string, string>> = {
  "white-tee-red-circles": "white-tee-red-circles-2",
  "black-tee-yellow-stripes": "black-tee-yellow-stripes-2",
  "natural-tee-black-squares": "natural-tee-black-squares-2",
  "black-long-sleeve-grid": "black-long-sleeve-grid-2",
  "white-long-sleeve-dots": "white-long-sleeve-dots-2",
  "red-long-sleeve-lines": "red-long-sleeve-lines-2",
  "grey-hoodie-yellow-squares": "grey-hoodie-yellow-squares-2",
  "black-hoodie-red-arcs": "black-hoodie-red-arcs-2",
  "natural-hoodie-circles": "natural-hoodie-circles-2",
  "natural-sweatshirt-waves": "natural-sweatshirt-waves-2",
  "grey-sweatshirt-triangles": "grey-sweatshirt-triangles-2",
  "black-sweatshirt-shapes": "black-sweatshirt-shapes-2",
  "natural-tote-waves": "natural-tote-waves-2",
  "black-tote-yellow-grid": "black-tote-yellow-grid-2",
  "natural-tote-red-circles": "natural-tote-red-circles-3",
  "scene-hero-wide": "scene-hero-wide-2",
  "scene-hero-tall": "scene-hero-tall-2",
  "scene-tile-2": "scene-tile-2-2",
  "scene-tile-3": "scene-tile-3-2",
  "scene-tile-5": "scene-tile-5-2",
  "scene-line": "scene-line-2",
  "scene-studio-2": "scene-studio-2-2",
  "scene-studio-4": "scene-studio-4-2",
  "scene-story": "scene-story-2",
};
const file = (name: string) => REMADE[name] ?? name;
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/** Hibr's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("تيشيرتات وهودي بتصاميم مطبوعة", "Tees and hoodies with printed designs")],
  hero: {
    alt: L("تيشيرتات مطبوعة معلّقة بمشابك على حبل في استوديو طباعة بجدار خرساني", "Printed tees pegged on a line in a print studio with a concrete wall"),
    title: L("تيشيرتات بتصاميم مطبوعة", "Tees with printed designs"),
    line: L("تيشيرتات وهودي وسويت شيرت وحقائب قماش بأشكال وخطوط مطبوعة.", "Tees, hoodies, sweatshirts and tote bags printed with shapes and lines."),
    cta: L("تسوّق التصاميم", "Shop the designs"),
  },
  categories: {
    title: L("من التيشيرت إلى الحقيبة", "From tee to tote"),
    line: L("تيشيرتات بأكمام قصيرة وطويلة، وهودي وسويت شيرت وحقائب قماش.", "Short and long-sleeve tees, hoodies, sweatshirts and tote bags."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث التصاميم المطبوعة في المتجر.", "The newest printed designs in the shop."),
    },
  },
  banner: {
    eyebrow: L("الإصدار الحالي", "This drop"),
    title: L("أشكال وخطوط", "Shapes and lines"),
    line: L("دوائر ومربعات وخطوط مطبوعة على تيشيرتات وهودي وسويت شيرت.", "Circles, squares and lines printed on tees, hoodies and sweatshirts."),
    cta: L("كل التصاميم", "All designs"),
    alt: L("تيشيرتات وهودي مطبوعة معلّقة بمشابك صفراء على حبل طويل فوق طاولة طباعة", "Printed tees and hoodies on yellow pegs along a long line over a print table"),
  },
  lookbook: {
    line: L("من طاولة الطباعة", "From the print table"),
  },
  newsletter: {
    title: L("تصاميم جديدة أولًا بأول", "New designs as they land"),
    line: L("رسالة عند نزول إصدار جديد إلى المتجر.", "A message when a new drop lands in the shop."),
  },
  footer: { line: L("تيشيرتات وهودي وسويت شيرت وحقائب قماش بتصاميم مطبوعة.", "Tees, hoodies, sweatshirts and tote bags with printed designs.") },
  about: {
    title: L("تصاميم مطبوعة على الملابس", "Designs printed on clothes"),
    line: L("تيشيرتات وهودي وسويت شيرت وحقائب قماش.", "Tees, hoodies, sweatshirts and tote bags."),
    alt: L("طاولة طباعة عليها إطار شاشة ومِمسحة وأحواض ألوان حمراء وصفراء وسوداء", "A print table with a screen frame, a squeegee and trays of red, yellow and black colour"),
    text: L(
      "نطرح تصاميم بأشكال وخطوط مطبوعة على التيشيرتات والهودي والسويت شيرت وحقائب القماش، في إصدارات جديدة.\nوتجد تفاصيل كل قطعة ومقاساتها وطريقة العناية بها في صفحتها.",
      "We release designs of printed shapes and lines on tees, hoodies, sweatshirts and tote bags, in new drops.\nEach piece's page has its details, sizes and care, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي تصميم أو مقاس.", "Ask us about any design or size."),
  },
  faq: {
    line: L("المقاسات والتصاميم والطلبات.", "Sizes, designs and orders."),
    items: [
      { question: L("كيف أختار المقاس المناسب؟", "How do I choose my size?"), answer: L("تجد المقاسات المتاحة في صفحة كل منتج، وتواصل معنا إذا احتجت إلى مساعدة.", "Each product's page lists its sizes, and you can contact us if you need help.") },
      { question: L("كيف أعتني بالقطعة المطبوعة؟", "How do I care for a printed piece?"), answer: L("تجد طريقة الغسيل والعناية في صفحة كل منتج.", "Each product's page sets out how to wash and care for it.") },
      { question: L("أين أجد خامة القطعة؟", "Where do I find a piece's fabric?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "drop-date": L("إصدار الشتاء", "Winter drop"),
    "studio-alt-1": L("أحواض ألوان حمراء وصفراء وسوداء ومِمسحة طباعة على طاولة", "Trays of red, yellow and black colour and a squeegee on a table"),
    "studio-alt-2": L("تيشيرتات مطوية في أكوام حسب اللون على رف خشبي", "Tees folded in stacks by colour on a wooden shelf"),
    "studio-alt-3": L("هودي رمادي بطبعة دوائر على شمّاعة أمام جدار خام", "A grey hoodie with a circles print on a hanger against a raw wall"),
    "studio-alt-4": L("إطار شاشة طباعة مستند إلى الجدار بجانب لفّة ورق", "A print screen frame against the wall beside a roll of paper"),
  },
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    banner: scene("line"),
    story: scene("story"),
    lookbook: [scene("studio-1"), scene("studio-2"), scene("studio-3"), scene("studio-4")],
  },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, one tee, long-sleeve tee, hoodie and sweatshirt in each; the drop
 * line shows the featured four after them (one of each again); the tote bags
 * come last, so the category row (the tote bags, the 4th category) repeats
 * none of the others.
 */
const pieces: Piece[] = [
  ["white-tee-red-circles", "tees", "تيشيرت أبيض بطبعة دوائر حمراء", "White tee, red circles print", 690, "تيشيرت أبيض بقصّة مستقيمة ودوائر حمراء مطبوعة في الأمام.", "A straight-cut white tee with red circles printed on the front."],
  ["black-long-sleeve-grid", "long-sleeves", "تيشيرت أسود بأكمام طويلة بطبعة شبكة", "Black long-sleeve tee, grid print", 850, "تيشيرت أسود بأكمام طويلة وشبكة خطوط بيضاء مطبوعة في الأمام.", "A black long-sleeve tee with a white grid printed on the front."],
  ["grey-hoodie-yellow-squares", "hoodies", "هودي رمادي بطبعة مربعات صفراء", "Grey hoodie, yellow squares print", 1450, "هودي رمادي بقبعة وجيب أمامي ومربعات صفراء مطبوعة.", "A grey hoodie with a hood, a front pocket and printed yellow squares."],
  ["natural-sweatshirt-waves", "sweatshirts", "سويت شيرت بلون طبيعي بطبعة خطوط متموجة", "Natural sweatshirt, wavy lines print", 1250, "سويت شيرت بلون القماش الطبيعي وخطوط متموجة سوداء مطبوعة.", "A sweatshirt in natural cloth with black wavy lines printed on it."],
  ["black-tee-yellow-stripes", "tees", "تيشيرت أسود بطبعة خطوط صفراء", "Black tee, yellow stripes print", 690, "تيشيرت أسود وخطوط صفراء عريضة مطبوعة في الأمام.", "A black tee with wide yellow stripes printed on the front."],
  ["white-long-sleeve-dots", "long-sleeves", "تيشيرت أبيض بأكمام طويلة بطبعة نقاط", "White long-sleeve tee, dots print", 850, "تيشيرت أبيض بأكمام طويلة ونقاط حمراء وسوداء مطبوعة على الأكمام.", "A white long-sleeve tee with red and black dots printed on the sleeves."],
  ["black-hoodie-red-arcs", "hoodies", "هودي أسود بطبعة أقواس حمراء", "Black hoodie, red arcs print", 1450, "هودي أسود بقبعة وأقواس حمراء مطبوعة على الظهر.", "A black hoodie with a hood and red arcs printed on the back."],
  ["grey-sweatshirt-triangles", "sweatshirts", "سويت شيرت رمادي بطبعة مثلثات", "Grey sweatshirt, triangles print", 1250, "سويت شيرت رمادي ومثلثات حمراء وسوداء مطبوعة في الأمام.", "A grey sweatshirt with red and black triangles printed on the front."],
  ["natural-tee-black-squares", "tees", "تيشيرت بلون طبيعي بطبعة مربعات سوداء", "Natural tee, black squares print", 720, "تيشيرت بلون القماش الطبيعي ومربعات سوداء مطبوعة في الأمام.", "A natural cloth tee with black squares printed on the front."],
  ["red-long-sleeve-lines", "long-sleeves", "تيشيرت أحمر بأكمام طويلة بطبعة خطوط", "Red long-sleeve tee, lines print", 880, "تيشيرت أحمر بأكمام طويلة وخطوط بيضاء رفيعة مطبوعة.", "A red long-sleeve tee with fine white lines printed on it."],
  ["natural-hoodie-circles", "hoodies", "هودي بلون طبيعي بطبعة دوائر", "Natural hoodie, circles print", 1500, "هودي بلون القماش الطبيعي بقبعة ودوائر حمراء وصفراء مطبوعة.", "A natural cloth hoodie with a hood and printed red and yellow circles."],
  ["black-sweatshirt-shapes", "sweatshirts", "سويت شيرت أسود بطبعة أشكال", "Black sweatshirt, shapes print", 1300, "سويت شيرت أسود ودوائر ومربعات ومثلثات بيضاء مطبوعة.", "A black sweatshirt printed with white circles, squares and triangles."],
  ["natural-tote-red-circles", "totes", "حقيبة قماش بطبعة دوائر حمراء", "Tote bag, red circles print", 380, "حقيبة قماش بلون طبيعي ومقبضين طويلين ودوائر حمراء مطبوعة.", "A natural cloth tote with two long handles and printed red circles."],
  ["black-tote-yellow-grid", "totes", "حقيبة قماش سوداء بطبعة شبكة", "Black tote bag, grid print", 380, "حقيبة قماش سوداء وشبكة خطوط صفراء مطبوعة.", "A black cloth tote with a yellow grid printed on it."],
  ["natural-tote-waves", "totes", "حقيبة قماش بطبعة خطوط متموجة", "Tote bag, wavy lines print", 360, "حقيبة قماش بلون طبيعي وخطوط متموجة سوداء مطبوعة.", "A natural cloth tote with black wavy lines printed on it."],
];

/** The drop line's pieces: the store's featured products, here the four after the two grids. */
export const DROP_SLUGS: readonly string[] = pieces.slice(8, 12).map(([slug]) => slug);

const catalogue = demoStore({
  name: L("حبر", "Hibr"),
  description: L("تيشيرتات وهودي وسويت شيرت وحقائب قماش بتصاميم مطبوعة.", "Tees, hoodies, sweatshirts and tote bags with printed designs."),
  categories: [
    ["tees", "تيشيرتات مطبوعة", "Printed tees", scene("tile-1")],
    ["long-sleeves", "تيشيرتات بأكمام طويلة", "Long-sleeve tees", scene("tile-2")],
    ["hoodies", "هودي", "Hoodies", scene("tile-3")],
    // 4th, not 5th: the category row shows the store's 4th category at most (a store may have only four).
    ["totes", "حقائب قماش", "Tote bags", scene("tile-5")],
    ["sweatshirts", "سويت شيرت", "Sweatshirts", scene("tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: DROP_SLUGS.includes(slug) },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
