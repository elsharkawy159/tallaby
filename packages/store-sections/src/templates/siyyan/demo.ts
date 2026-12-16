/**
 * Siyyan's demo store and its own content (`siyyan`, an alternate template of
 * the womens-boutique niche for women's matching sets and co-ords; it takes
 * no pack): Nasaq, a shop of two-piece sets, shirts and blouses, trousers and
 * skirts, and knitwear.
 *
 * Photos: NOT MADE YET (Codex was out of usage on 2026-12-16). The brief and
 * the prompt are ready in `.editions-inbox/16-alternates/siyyan/codex/`
 * (`codex-prompt.md`, entry in `docs/systems/editions-photos.md`), with the
 * theme's palette (saffron thread, pattern-paper blue-grey, cool white, deep
 * ink, and the garments' own sage, navy, ivory, rose, sky and oat) and the
 * modest bar: full sets, shirts, blouses, long trousers and long skirts,
 * folded or laid flat, or on flat wooden hangers on a rail; no people,
 * mannequins or body forms, no labels or text. They go to library-media
 * `editions/womens-boutique-siyyan/` (not shared with Jouri's photos):
 * twelve square 1:1 flat-lay packshots on white (three per category, the
 * theme's product stage), the rail of sets in a plaster studio
 * (`scene-hero-wide`, and its phone crop `scene-hero-tall`), the four category
 * tiles (`scene-tile-1` … `-4`, 3:4), the long table of shirts and blouses
 * laid flat (`scene-banner`, 21:9) and the sage linen set laid flat
 * (`scene-story`, 4:5: the set section's photo, also the About page's). No
 * photo is used twice on the home.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the garments, fabrics, colours and sizes only; never the body; no
 * quality claims, no delivery, returns, ratings, counts or urgency. `sold90`
 * only orders the best sellers; it is never shown. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

/** The library-media folder of this theme's photos: the niche, then the theme (an alternate never shares the primary's). */
export const PHOTOS = "womens-boutique-siyyan";
const P = (slug: string) => editionPhoto(PHOTOS, slug);
const scene = (slot: string) => editionPhoto(PHOTOS, `scene-${slot}`);

/** The shop's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أطقم من قطعتين وقمصان وبلوزات وبناطيل", "Two-piece sets, shirts, blouses and trousers"),
    L("المقاسات والخامة في صفحة كل قطعة", "Sizes and fabric on every product page"),
    L("تواصل معنا لأي سؤال عن المقاس", "Contact us with any question about sizes"),
  ],
  hero: {
    alt: L("علّاقة خشبية في استوديو بجدار رمادي فاتح عليها أطقم من قطعتين بألوان هادئة", "A wooden rail in a pale grey studio holding two-piece sets in calm colours"),
    eyebrow: L("أطقم نسائية", "Women's sets"),
    title: L("أطقم وقمصان وبناطيل متناسقة", "Matching sets, shirts and trousers"),
    line: L("أطقم من قطعتين، وقمصان وبلوزات وبناطيل وتنانير بألوان تتناسق معًا.", "Two-piece sets, plus shirts, blouses, trousers and skirts in colours that go together."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القطع في المتجر.", "The newest pieces in the shop."),
    },
  },
  // The set section (the kit's story slots).
  story: {
    alt: L("طقم قميص وبنطلون من الكتان الأخضر الفاتح مفرود على سطح رمادي فاتح", "A sage linen shirt and trousers set laid flat on a pale grey surface"),
    eyebrow: L("الطقم وقطعه", "The set and its pieces"),
    title: L("طقم واحد من قطعتين", "One set, two pieces"),
    text: L(
      "القميص والبنطلون من الخامة واللون نفسيهما، ولكل قطعة صفحتها ومقاساتها.",
      "The shirt and the trousers share one fabric and colour, and each piece has its own page and sizes.",
    ),
    cta: L("تسوّق الطقم", "Shop the set"),
  },
  // The wide table photo (the kit's banner slots).
  banner: {
    alt: L("طاولة طويلة عليها قمصان وبلوزات مفرودة بألوان سادة ومقلّمة", "A long table with shirts and blouses laid flat in plain colours and stripes"),
    eyebrow: L("قمصان وبلوزات", "Shirts and blouses"),
    title: L("قمصان وبلوزات سادة ومقلّمة", "Plain and striped shirts and blouses"),
    line: L("كتان وقطن وساتان، ولكل قطعة صورها ومقاساتها.", "Linen, cotton and satin, each piece with its photos and sizes."),
    cta: L("كل المنتجات", "All products"),
  },
  newsletter: {
    title: L("جديد المتجر", "New in the shop"),
    line: L("رسالة عن الأطقم والقطع الجديدة في المتجر.", "A letter about new sets and pieces in the shop."),
  },
  footer: { line: L("نسق: أطقم من قطعتين وقمصان وبلوزات وبناطيل وتنانير.", "Nasaq: two-piece sets, shirts, blouses, trousers and skirts.") },
  about: {
    line: L("متجر أطقم وملابس نسائية.", "A shop of women's sets and clothing."),
    alt: L("طقم قميص وبنطلون من الكتان الأخضر الفاتح مفرود", "A sage linen shirt and trousers set laid flat"),
    title: L("أطقم وقطع تتناسق معًا", "Sets and pieces that go together"),
    text: L(
      "في نسق نبيع أطقمًا من قطعتين، وقمصانًا وبلوزات، وبناطيل وتنانير، وقطع تريكو.\nولكل قطعة صفحة بصورها ومقاساتها وخامتها.",
      "At Nasaq we sell two-piece sets, shirts and blouses, trousers and skirts, and knitwear.\nEvery piece has a page with its photos, sizes and fabric.",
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
      { question: L("هل تُباع قطع الطقم منفصلة؟", "Are a set's pieces sold separately?"), answer: L("إن كانت القطعة متاحة وحدها فستجد لها صفحة في المتجر.", "When a piece is sold on its own, it has its own page in the shop.") },
      { question: L("ما خامة كل قطعة؟", "What is each piece made of?"), answer: L("تجد الخامة وطريقة العناية في صفحة كل منتج.", "Fabric and care are on each product's page.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-tall") }, story: scene("story"), banner: scene("banner") },
};

const catalogue = demoStore({
  name: L("نسق", "Nasaq"),
  description: L("أطقم من قطعتين، وقمصان وبلوزات، وبناطيل وتنانير، وقطع تريكو.", "Two-piece sets, shirts and blouses, trousers and skirts, and knitwear."),
  categories: [
    ["sets", "أطقم", "Sets", scene("tile-1")],
    ["shirts-blouses", "قمصان وبلوزات", "Shirts and blouses", scene("tile-2")],
    ["trousers-skirts", "بناطيل وتنانير", "Trousers and skirts", scene("tile-3")],
    ["knitwear", "قطع تريكو", "Knitwear", scene("tile-4")],
  ],
  // Newest first (the list order): the main grid shows the first four, from the first three categories. The set
  // section shows the dearest of the 1st, 2nd and 3rd categories: the sage linen set, its shirt and its trousers,
  // none of the newest four. Best sellers (`sold90`): the striped shirt, the oat trousers and two knit pieces (the
  // library grid), none of those seven.
  products: [
    ["oat-linen-set", "sets", "طقم قميص وبنطلون واسع من الكتان البيج", "Oat linen shirt and wide trousers set", P("oat-linen-set"), 1450, { sold90: 90, isFeatured: true }],
    ["ivory-satin-blouse", "shirts-blouses", "بلوزة ساتان عاجية بأكمام طويلة", "Ivory satin blouse with long sleeves", P("ivory-satin-blouse"), 690, { sold90: 80 }],
    ["navy-pleated-skirt", "trousers-skirts", "تنورة طويلة كحلي بكسرات", "Long navy pleated skirt", P("navy-pleated-skirt"), 750, { sold90: 70 }],
    ["rose-crepe-set", "sets", "طقم بلوزة وبنطلون من الكريب الوردي", "Rose crepe blouse and trousers set", P("rose-crepe-set"), 1350, { sold90: 60 }],
    ["sage-linen-set", "sets", "طقم قميص وبنطلون من الكتان الأخضر الفاتح", "Sage linen shirt and trousers set", P("sage-linen-set"), 1650, { sold90: 120 }],
    ["sage-linen-shirt", "shirts-blouses", "قميص كتان أخضر فاتح", "Sage linen shirt", P("sage-linen-shirt"), 790, { sold90: 110 }],
    ["sage-linen-trousers", "trousers-skirts", "بنطلون كتان أخضر فاتح واسع", "Sage linen wide trousers", P("sage-linen-trousers"), 850, { sold90: 100 }],
    ["sky-striped-shirt", "shirts-blouses", "قميص قطن مقلّم أزرق فاتح", "Sky blue striped cotton shirt", P("sky-striped-shirt"), 620, { sold90: 600 }],
    ["oat-wide-trousers", "trousers-skirts", "بنطلون قطن بيج واسع", "Oat cotton wide trousers", P("oat-wide-trousers"), 680, { sold90: 520 }],
    ["cream-knit-top", "knitwear", "بلوزة تريكو كريمية بأكمام قصيرة", "Cream knit top with short sleeves", P("cream-knit-top"), 540, { sold90: 480 }],
    ["navy-knit-cardigan", "knitwear", "كارديجان تريكو كحلي", "Navy knit cardigan", P("navy-knit-cardigan"), 720, { sold90: 440 }],
    ["rose-knit-top", "knitwear", "بلوزة تريكو وردية بياقة", "Rose knit top with a collar", P("rose-knit-top"), 560, { sold90: 150 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
