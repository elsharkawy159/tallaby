/**
 * Khuzama's demo store and its own content (`khuzama`, the second alternate
 * template of the womens-boutique niche; it takes no pack): Batla, a small
 * boutique of blouses and shirts, tops and tees, dresses, skirts and
 * trousers, and knitwear.
 *
 * Photos: NOT MADE YET. The prompts are in
 * `.editions-inbox/16-alternates/womens-boutique-khuzama/PROMPTS.md`; they go
 * to library-media `editions/womens-boutique-khuzama/` (not shared with
 * Jouri's or Siyyan's): seventeen square 1:1 packshots on white, one garment
 * alone on a plain wooden hanger in the upper three quarters of the frame
 * (the theme's product stage; the overlay card's name sits under it), the
 * five category tiles (`scene-tile-1` … `-5`, 3:4), the hero's blouse on a
 * hanger against a soft wall (`scene-hero`, 1:1: the hero's stage is
 * square), the week's rail photo (`scene-rail`, 3:4: a rail by a window), the
 * founder's flat-lay with a dried lavender sprig (`scene-story`, 4:5: the
 * seller replaces it with their own photo; also the About page's) and the
 * boutique rail by a window (`scene-banner`, 21:9). No people, mannequins or
 * body forms; no labels, logos or lettering. No photo is used twice on the
 * home.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the garments, colours, fabrics and sizes only; never the body; no
 * quality claims, no delivery, returns, ratings, counts or urgency. `sold90`
 * only orders the best sellers; it is never shown. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

/** The library-media folder of this theme's photos: the niche, then the theme (an alternate never shares the primary's). */
export const PHOTO_FOLDER = "womens-boutique-khuzama";
const P = (slug: string) => editionPhoto(PHOTO_FOLDER, slug);
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, `scene-${slot}`);

/** The shop's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("بلوزات وتوبات وفساتين وتنانير", "Blouses, tops, dresses and skirts"),
    L("المقاسات والخامة في صفحة كل قطعة", "Sizes and fabric on every product page"),
    L("تواصل معنا لأي سؤال عن المقاس", "Contact us with any question about sizes"),
  ],
  hero: {
    alt: L("بلوزة بيضاء على علّاقة خشبية أمام جدار وردي فاتح", "A white blouse on a wooden hanger against a pale pink wall"),
    eyebrow: L("ملابس نسائية", "Women's clothing"),
    title: L("بلوزات وفساتين وتوبات", "Blouses, dresses and tops"),
    line: L("بلوزات وتوبات وفساتين وتنانير لكل يوم، ولكل قطعة صورها ومقاساتها.", "Blouses, tops, dresses and skirts for every day, each with its photos and sizes."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: {
      title: L("أحدث القطع", "The newest pieces"),
      line: L("آخر ما وصل إلى المتجر.", "The latest arrivals in the shop."),
    },
  },
  // The week's rail: the note is the lookbook line; its title, signature, photo description and chips are the theme's own.
  lookbook: {
    line: L("قطع اخترناها للأيام العادية وللمناسبات، ولكل قطعة صورها ومقاساتها في صفحتها.", "Pieces we chose for everyday and for occasions; each has its photos and sizes on its page."),
  },
  // The founder's story (the kit's story slots).
  story: {
    alt: L("بلوزة مطوية بجانب غصن زهر مجفف على قماش كتان فاتح", "A folded blouse beside a dried flower sprig on pale linen"),
    eyebrow: L("من نحن", "About us"),
    title: L("متجر صغير لملابس نسائية", "A small women's clothing shop"),
    text: L(
      "أختار كل قطعة في المتجر بنفسي: بلوزات وتوبات وفساتين وتنانير بألوان هادئة. ولكل قطعة صفحة بصورها ومقاساتها وخامتها.",
      "I choose every piece in the shop myself: blouses, tops, dresses and skirts in calm colours. Each piece has a page with its photos, sizes and fabric.",
    ),
    cta: L("قصتنا", "Our story"),
  },
  // The boutique rail by a window (the kit's banner slots).
  banner: {
    alt: L("رف ملابس خشبي بجانب نافذة عليه فساتين وبلوزات على علّاقات خشبية", "A wooden clothes rail by a window with dresses and blouses on wooden hangers"),
    eyebrow: L("فساتين وبلوزات", "Dresses and blouses"),
    title: L("فساتين وبلوزات بألوان هادئة", "Dresses and blouses in calm colours"),
    line: L("فساتين طويلة وقصيرة، وبلوزات سادة ومنقّطة ومقلّمة.", "Long and short dresses, and plain, dotted and striped blouses."),
    cta: L("كل المنتجات", "All products"),
  },
  newsletter: {
    title: L("جديد المتجر في رسالة", "News from the shop"),
    line: L("رسالة عند وصول قطع جديدة إلى المتجر.", "A letter when new pieces arrive in the shop."),
  },
  footer: { line: L("بتلة: بلوزات وتوبات وفساتين وتنانير وقطع تريكو.", "Batla: blouses, tops, dresses, skirts and knitwear.") },
  about: {
    line: L("متجر ملابس نسائية.", "A women's clothing shop."),
    alt: L("بلوزة مطوية بجانب غصن زهر مجفف على قماش كتان فاتح", "A folded blouse beside a dried flower sprig on pale linen"),
    title: L("قطع نختارها واحدة واحدة", "Pieces we choose one by one"),
    text: L(
      "في بتلة نبيع بلوزات وقمصانًا، وتوبات وتيشيرتات، وفساتين، وتنانير وبناطيل، وقطع تريكو.\nولكل قطعة صفحة بصورها ومقاساتها وخامتها.",
      "At Batla we sell blouses and shirts, tops and tees, dresses, skirts and trousers, and knitwear.\nEvery piece has a page with its photos, sizes and fabric.",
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
      { question: L("ما خامة كل قطعة؟", "What is each piece made of?"), answer: L("تجد خامة كل قطعة في صفحتها.", "Each piece's fabric is on its page.") },
      { question: L("كيف أعتني بالقطعة؟", "How do I care for a piece?"), answer: L("تجد طريقة الغسيل والعناية في صفحة كل منتج.", "Each product's page sets out how to wash and care for it.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
    ],
  },
  custom: {
    "rail-title": L("على الرف الآن", "On the rail now"),
    "rail-sign": L("فريق المتجر", "The shop team"),
    "rail-alt": L("علّاقة خشبية بجانب نافذة عليها بلوزات وفساتين بألوان هادئة", "A wooden rail by a window holding blouses and dresses in calm colours"),
    "occasion-1": L("للعمل", "For work"),
    "occasion-2": L("لكل يوم", "Every day"),
    "occasion-3": L("للمناسبات", "For occasions"),
    "occasion-4": L("للخروج", "Going out"),
  },
  photos: { hero: { wide: scene("hero") }, story: scene("story"), banner: scene("banner"), lookbook: [scene("rail")] },
};

const catalogue = demoStore({
  name: L("بتلة", "Batla"),
  description: L("بلوزات وقمصان، وتوبات وتيشيرتات، وفساتين، وتنانير وبناطيل، وقطع تريكو.", "Blouses and shirts, tops and tees, dresses, skirts and trousers, and knitwear."),
  categories: [
    ["blouses-shirts", "بلوزات وقمصان", "Blouses and shirts", scene("tile-1")],
    ["tops-tees", "توبات وتيشيرتات", "Tops and tees", scene("tile-2")],
    ["dresses", "فساتين", "Dresses", scene("tile-3")],
    ["skirts-trousers", "تنانير وبناطيل", "Skirts and trousers", scene("tile-4")],
    ["knitwear", "كارديجان وتريكو", "Cardigans and knitwear", scene("tile-5")],
  ],
  // Newest first (the list order). The main grid shows the first four, the week's rail the next six (none of them a
  // skirt or trousers). The category row shows the 4th category's three (skirts and trousers). Best sellers (`sold90`):
  // the last four (the library grid), none of the other thirteen.
  products: [
    ["ivory-pintuck-blouse", "blouses-shirts", "بلوزة عاجية بكسرات صغيرة", "Ivory pintuck blouse", P("ivory-pintuck-blouse"), 690, { sold90: 120, isFeatured: true }],
    ["sage-shirt-dress", "dresses", "فستان قميص أخضر فاتح بحزام", "Sage shirt dress with a belt", P("sage-shirt-dress"), 1150, { sold90: 110 }],
    ["rose-ribbed-top", "tops-tees", "توب ريب وردي بأكمام قصيرة", "Rose ribbed top with short sleeves", P("rose-ribbed-top"), 380, { sold90: 100 }],
    ["cream-button-cardigan", "knitwear", "كارديجان تريكو كريمي بأزرار", "Cream knit cardigan with buttons", P("cream-button-cardigan"), 780, { sold90: 95 }],
    ["mauve-bow-blouse", "blouses-shirts", "بلوزة موف فاتح بفيونكة عند الرقبة", "Pale mauve blouse with a neck bow", P("mauve-bow-blouse"), 720, { sold90: 90 }],
    ["navy-dot-dress", "dresses", "فستان كحلي منقّط بأكمام طويلة", "Navy dotted dress with long sleeves", P("navy-dot-dress"), 1250, { sold90: 85 }],
    ["white-cotton-tee", "tops-tees", "تيشيرت قطن أبيض بياقة مستديرة", "White cotton tee with a round neck", P("white-cotton-tee"), 290, { sold90: 80 }],
    ["berry-short-cardigan", "knitwear", "كارديجان تريكو قصير بلون التوت", "Short berry knit cardigan", P("berry-short-cardigan"), 690, { sold90: 75 }],
    ["rose-floral-dress", "dresses", "فستان وردي بورود صغيرة", "Rose dress with small flowers", P("rose-floral-dress"), 1100, { sold90: 70 }],
    ["navy-striped-top", "tops-tees", "توب مقلّم كحلي وأبيض", "Navy and white striped top", P("navy-striped-top"), 420, { sold90: 65 }],
    ["oat-pleated-skirt", "skirts-trousers", "تنورة ميدي بيج بكسرات", "Oat pleated midi skirt", P("oat-pleated-skirt"), 640, { sold90: 60 }],
    ["black-wide-trousers", "skirts-trousers", "بنطلون أسود واسع", "Black wide trousers", P("black-wide-trousers"), 690, { sold90: 55 }],
    ["denim-midi-skirt", "skirts-trousers", "تنورة جينز ميدي", "Denim midi skirt", P("denim-midi-skirt"), 620, { sold90: 50 }],
    ["white-poplin-shirt", "blouses-shirts", "قميص بوبلين أبيض", "White poplin shirt", P("white-poplin-shirt"), 650, { sold90: 600 }],
    ["black-maxi-dress", "dresses", "فستان أسود طويل بأكمام طويلة", "Black maxi dress with long sleeves", P("black-maxi-dress"), 1200, { sold90: 560 }],
    ["grey-knit-vest", "knitwear", "صديري تريكو رمادي", "Grey knit vest", P("grey-knit-vest"), 590, { sold90: 520 }],
    ["sky-satin-blouse", "blouses-shirts", "بلوزة ساتان زرقاء فاتحة", "Sky blue satin blouse", P("sky-satin-blouse"), 750, { sold90: 480 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
