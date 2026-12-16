/**
 * Duha's demo store and its own content (`duha`, an alternate template of the
 * lingerie-sleepwear niche for modest pyjamas and home wear; it takes no
 * pack): Laylak, a shop of cotton and satin pyjama sets, house
 * galabeyas, robes and kids' pyjamas.
 *
 * Photos: generated with Codex on 2026-12-16 from the theme's brief
 * (`.editions-inbox/16-alternates/duha/codex/photo-brief.md`, for
 * `docs/systems/editions-photos.md`), with the theme's palette (dusk mauve,
 * lilac linen, pillow white, aubergine grey, and the garments' own colours)
 * and the modest bar: full pyjama sets, house galabeyas and robes only,
 * folded or laid flat, or on flat wooden hangers on wall pegs; no lingerie,
 * nothing revealing, no people, mannequins or body forms, no labels or text.
 * Every image checked by eye. In library-media
 * `editions/lingerie-sleepwear-duha/` (not shared with Vella's photos):
 * twelve 3:4 flat-lay packshots on one lilac-grey paper (three per category,
 * the theme's product stage), the bedroom corner with its stack of folded
 * sets (`scene-hero-wide`, and its phone crop `scene-hero-tall`), the four
 * category tiles (`scene-tile-1` … `-4`, 3:4), the oak dresser under the
 * window (`scene-banner`, 21:9) and the satin set beside the waffle robe
 * (`scene-story`, 4:5; also the About page's photo). No photo is used twice
 * on the home.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the garments, fabrics, colours and sizes only; never sleep, mornings,
 * the home or the body; no quality claims, no delivery, returns, ratings,
 * counts or urgency. `sold90` only orders the best sellers; it is never shown.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

/** The library-media folder of this theme's photos: the niche, then the theme (an alternate never shares the primary's). */
export const PHOTOS = "lingerie-sleepwear-duha";
const P = (slug: string) => editionPhoto(PHOTOS, slug);
const scene = (slot: string) => editionPhoto(PHOTOS, `scene-${slot}`);

/** The shop's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("بيجامات قطن وساتان وجلابيات بيت وأرواب", "Cotton and satin pyjamas, house galabeyas and robes"),
    L("المقاسات والخامة في صفحة كل قطعة", "Sizes and fabric on every product page"),
    L("تواصل معنا لأي سؤال عن المقاس", "Contact us with any question about sizes"),
  ],
  hero: {
    alt: L("طرف سرير بمفرش أبيض ومقعد خشبي عليه أطقم بيجامات مطوية بألوان هادئة", "The end of a bed in white linen and an oak bench holding folded pyjama sets in calm colours"),
    eyebrow: L("بيجامات وملابس بيت", "Pyjamas and home wear"),
    title: L("بيجامات وجلابيات وأرواب", "Pyjamas, galabeyas and robes"),
    line: L("أطقم قطن وساتان بأكمام طويلة وبناطيل طويلة، ومقاسات للكبار والأطفال.", "Cotton and satin sets with long sleeves and long trousers, in sizes for adults and children."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  custom: {
    // The hero's second link (to the newest pieces).
    "hero-new": L("وصل حديثًا", "New in"),
    // The shop-by-fabric section.
    "fabrics-title": L("تسوّق حسب الخامة", "Shop by fabric"),
    "fabrics-line": L("اختر الخامة لترى القطع المصنوعة منها.", "Pick a fabric to see the pieces made from it."),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("أطقم قطن وساتان وجلابيات وأرواب وبيجامات أطفال.", "Cotton and satin sets, galabeyas, robes and kids' pyjamas."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القطع في المتجر.", "The newest pieces in the shop."),
    },
  },
  // The wide dresser photo (the kit's banner slots).
  banner: {
    alt: L("خزانة خشبية منخفضة تحت نافذة عليها أطقم بيجامات مطوية وروب أبيض", "A low oak dresser under a window with folded pyjama sets and a white robe"),
    eyebrow: L("ألوان هادئة", "Calm colours"),
    title: L("أطقم بألوان سادة ومقلّمة", "Plain and striped sets"),
    line: L("ألوان موف وأخضر فاتح وكحلي وأزرق مقلّم، لكل قطعة صورها ومقاساتها.", "Mauve, sage, navy and blue stripes, each piece with its photos and sizes."),
    cta: L("كل المنتجات", "All products"),
  },
  story: {
    alt: L("طقم بيجامة ساتان موف مطوي بجانب روب أبيض من قطن الوافل", "A mauve satin pyjama set folded beside a white waffle-cotton robe"),
    eyebrow: L("الخامات", "Fabrics"),
    title: L("قطن وساتان وتريكو وكستور", "Cotton, satin, jersey and flannel"),
    text: L(
      "الخامة وطريقة العناية والمقاسات في صفحة كل قطعة، لتختار الطقم والمقاس قبل الطلب.",
      "Fabric, care and sizes are on every product page, so you can pick the set and the size before you order.",
    ),
    cta: L("تصفّح المنتجات", "Browse products"),
  },
  newsletter: {
    title: L("جديد المتجر", "New in the shop"),
    line: L("رسالة عن الأطقم والألوان الجديدة في المتجر.", "A letter about new sets and colours in the shop."),
  },
  footer: { line: L("ليلك: بيجامات قطن وساتان وجلابيات بيت وأرواب وبيجامات أطفال.", "Laylak: cotton and satin pyjamas, house galabeyas, robes and kids' pyjamas.") },
  about: {
    line: L("متجر بيجامات وملابس بيت.", "A shop of pyjamas and home wear."),
    alt: L("طقم بيجامة ساتان موف مطوي بجانب روب أبيض", "A mauve satin pyjama set folded beside a white robe"),
    title: L("بيجامات وملابس بيت محتشمة", "Modest pyjamas and home wear"),
    text: L(
      "في ليلك نبيع أطقم بيجامات من القطن والساتان، وجلابيات بيت وأرواب، وبيجامات للأطفال.\nولكل قطعة صفحة بصورها ومقاساتها وخامتها.",
      "At Laylak we sell cotton and satin pyjama sets, house galabeyas, robes and kids' pyjamas.\nEvery piece has a page with its photos, sizes and fabric.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن المقاسات أو الخامات أو أي قطعة.", "Ask us about sizes, fabrics or any piece."),
  },
  faq: {
    line: L("المقاسات والخامات والطلبات.", "Sizes, fabrics and orders."),
    items: [
      { question: L("كيف أختار المقاس؟", "How do I choose my size?"), answer: L("المقاسات المتاحة في صفحة كل قطعة، ويمكنك سؤالنا قبل الطلب.", "Each piece's sizes are on its page, and you can ask us before you order.") },
      { question: L("ما خامة كل قطعة؟", "What is each piece made of?"), answer: L("تجد الخامة وطريقة العناية في صفحة كل منتج.", "Fabric and care are on each product's page.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-tall") }, story: scene("story"), banner: scene("banner") },
};

const catalogue = demoStore({
  name: L("ليلك", "Laylak"),
  description: L("بيجامات قطن وساتان، وجلابيات بيت وأرواب، وبيجامات أطفال.", "Cotton and satin pyjamas, house galabeyas, robes and kids' pyjamas."),
  categories: [
    ["cotton-sets", "أطقم بيجامات قطن", "Cotton pyjama sets", scene("tile-1")],
    ["satin-sets", "بيجامات ساتان", "Satin pyjamas", scene("tile-2")],
    ["galabeyas-robes", "جلابيات بيت وأرواب", "House galabeyas and robes", scene("tile-3")],
    ["kids", "بيجامات أطفال", "Kids' pyjamas", scene("tile-4")],
  ],
  // Newest first (the list order): the main grid shows the first four, from the first three categories. Best sellers
  // (`sold90`): the striped cotton set, the champagne satin, the striped galabeya and the waffle robe (the library
  // grid), none of the newest four. The 4th category, the kids' pyjamas in the home's row, holds none of those eight.
  products: [
    ["mauve-satin-pyjama-set", "satin-sets", "بيجامة ساتان موف بياقة", "Mauve satin pyjama set with a collar", P("mauve-satin-pyjama-set"), 1150, { sold90: 300, isFeatured: true }],
    ["floral-cotton-pyjama-set", "cotton-sets", "بيجامة تريكو بيضاء بورود صغيرة", "White jersey pyjama set with small flowers", P("floral-cotton-pyjama-set"), 690, { sold90: 250 }],
    ["lilac-embroidered-galabeya", "galabeyas-robes", "جلابية بيت ليلكي بياقة مطرّزة", "Lilac house galabeya with an embroidered neckline", P("lilac-embroidered-galabeya"), 780, { sold90: 220 }],
    ["sage-cotton-pyjama-set", "cotton-sets", "بيجامة قطن أخضر فاتح بحواف بيضاء", "Sage cotton pyjama set with white piping", P("sage-cotton-pyjama-set"), 720, { sold90: 180 }],
    ["striped-cotton-pyjama-set", "cotton-sets", "بيجامة قطن مقلّمة أزرق وأبيض", "Blue and white striped cotton pyjama set", P("striped-cotton-pyjama-set"), 720, { sold90: 600 }],
    ["champagne-satin-pyjama-set", "satin-sets", "بيجامة ساتان شامبين", "Champagne satin pyjama set", P("champagne-satin-pyjama-set"), 1150, { sold90: 520 }],
    ["navy-satin-pyjama-set", "satin-sets", "بيجامة ساتان كحلي بحواف بيضاء", "Navy satin pyjama set with white piping", P("navy-satin-pyjama-set"), 1150, { sold90: 200 }],
    ["striped-house-galabeya", "galabeyas-robes", "جلابية بيت مقلّمة رمادي وأبيض", "Grey and white striped house galabeya", P("striped-house-galabeya"), 650, { sold90: 480 }],
    ["white-waffle-robe", "galabeyas-robes", "روب قطن وافل أبيض", "White waffle-cotton robe", P("white-waffle-robe"), 890, { sold90: 440 }],
    ["kids-stars-pyjama-set", "kids", "بيجامة أطفال كحلي بنجوم صغيرة", "Kids' navy pyjama set with small stars", P("kids-stars-pyjama-set"), 420, { sold90: 150 }],
    ["kids-butter-pyjama-set", "kids", "بيجامة أطفال قطن أصفر فاتح", "Kids' butter-yellow cotton pyjama set", P("kids-butter-pyjama-set"), 390, { sold90: 120 }],
    ["kids-check-flannel-set", "kids", "بيجامة أطفال كستور كاروهات", "Kids' check flannel pyjama set", P("kids-check-flannel-set"), 450, { sold90: 100 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
