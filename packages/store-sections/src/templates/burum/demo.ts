/**
 * Burum's demo store and its own content (`burum`, an alternate template of
 * the kidswear niche; it takes no pack): Toota, a shop of children's and baby
 * clothes (sets, pyjamas, dresses, T-shirts and school clothes) in calm
 * solid colours.
 *
 * Photos: generated with Codex on 2026-12-16 from the theme's brief
 * (`.editions-inbox/16-alternates/burum/codex/photo-brief.md`, for
 * `docs/systems/editions-photos.md`), with the theme's palette (petal milk,
 * butter oat, eucalyptus, dusty rose, birch and oak, unbleached linen, and
 * the garments' own soft colours) and the fashion bar: plain children's
 * garments only (no prints, text, logos or tags, no toys with faces), as flat
 * lays, folded stacks or on small wooden hangers along a low rail; never on a
 * child, people, mannequins or body forms. Every image checked by eye. In
 * library-media `editions/kidswear-burum/` (not shared with Fashion warm's
 * photos): twelve 1:1 flat-lay packshots on white (three per category), the
 * two small photos in the hero's headline (`scene-hero-wide`: folded knits on
 * linen; `scene-hero-pill`: the low rail of tiny garments), the four category
 * tiles (`scene-tile-1` … `-4`, 3:4), the wide rail (`scene-banner`, 21:9) and
 * the open birch wardrobe (`scene-story`, 4:5; also the About page's photo).
 * No photo is used twice on the home.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the clothes, fabrics, colours, sizes and the catalogue only; no safety
 * or material certifications, no quality claims, no delivery, returns,
 * ratings, counts or urgency. `sold90` only orders the best sellers; it is
 * never shown. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

/** The library-media folder of this theme's photos: the niche, then the theme (an alternate never shares the primary's). */
export const PHOTOS = "kidswear-burum";
const P = (slug: string) => editionPhoto(PHOTOS, slug);
const scene = (slot: string) => editionPhoto(PHOTOS, `scene-${slot}`);
const search = (word: string) => `/products?search=${encodeURIComponent(word)}`;

/** Toota's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أطقم وبيجامات وفساتين للأطفال والمواليد", "Sets, pyjamas and dresses for children and babies"),
    L("المقاسات في صفحة كل قطعة", "Sizes on every product page"),
    L("تواصل معنا لأي سؤال عن المقاس", "Contact us with any question about sizes"),
  ],
  // The hero's quick links, in order: each searches the shop for its kind.
  nav: [
    { label: L("أطقم", "Sets"), href: search("طقم") },
    { label: L("بيجامات", "Pyjamas"), href: search("بيجامة") },
    { label: L("فساتين", "Dresses"), href: search("فستان") },
    { label: L("ملابس المدرسة", "School clothes"), href: search("للمدرسة") },
  ],
  hero: {
    alt: L("قطع تريكو صغيرة مطوية بألوان هادئة على قماش كتان", "Small folded knits in calm colours on linen"),
    eyebrow: L("ملابس أطفال ومواليد", "Children's and baby clothes"),
    title: L("أطقم وبيجامات", "Sets, pyjamas"),
    line: L("ملابس قطن وكتان وتريكو بألوان هادئة، والمقاسات في صفحة كل قطعة.", "Cotton, linen and knitwear in calm colours, with sizes on every product page."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  // The hero's headline runs on after the first small photo, then after the second.
  custom: {
    "hero-mid": L("وفساتين", "and dresses"),
    "hero-end": L("للصغار", "for little ones"),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("أطقم وبيجامات وفساتين وملابس للمدرسة.", "Sets, pyjamas, dresses and school clothes."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القطع في المتجر.", "The newest pieces in the shop."),
    },
  },
  // The wide rail (the kit's banner slots).
  banner: {
    alt: L("علّاقة خشبية منخفضة عليها ملابس أطفال صغيرة بألوان هادئة على شمّاعات خشبية", "A low birch rail of tiny children's clothes in calm colours on small wooden hangers"),
    eyebrow: L("ألوان هادئة", "Calm colours"),
    title: L("قطع صغيرة بألوان هادئة", "Little pieces in calm colours"),
    line: L("أصفر فاتح وأخضر هادئ ووردي وسماوي، بألوان تتناسق معًا.", "Butter, sage, blush and powder blue, in colours that go together."),
    cta: L("كل المنتجات", "All products"),
  },
  story: {
    alt: L("دولاب أطفال خشبي مفتوح فيه ملابس مطوية وقطعتان على شمّاعات", "An open birch children's wardrobe with folded clothes and two pieces on hangers"),
    eyebrow: L("الخامات والمقاسات", "Fabrics and sizes"),
    title: L("قطن وكتان وتريكو", "Cotton, linen and knit"),
    text: L(
      "في صفحة كل قطعة تجد خامتها ومقاساتها وطريقة العناية بها، لتختار المقاس المناسب قبل الطلب.",
      "Every piece's page lists its fabric, sizes and care, so you can choose the right size before you order.",
    ),
    cta: L("تصفّح المنتجات", "Browse products"),
  },
  newsletter: {
    title: L("جديد المتجر", "New in the shop"),
    line: L("رسالة عن القطع والمقاسات الجديدة في المتجر.", "A letter about new pieces and sizes in the shop."),
  },
  footer: { line: L("توتة: ملابس أطفال ومواليد، أطقم وبيجامات وفساتين وملابس للمدرسة.", "Toota: children's and baby clothes, sets, pyjamas, dresses and school clothes.") },
  about: {
    line: L("متجر ملابس أطفال ومواليد.", "A shop of children's and baby clothes."),
    alt: L("دولاب أطفال خشبي مفتوح فيه ملابس مطوية", "An open birch children's wardrobe with folded clothes"),
    title: L("ملابس صغيرة بألوان هادئة", "Little clothes in calm colours"),
    text: L(
      "في توتة نبيع أطقمًا وبيجامات وفساتين وتيشيرتات وملابس للمدرسة، من القطن والكتان والتريكو.\nولكل قطعة صفحة بصورها ومقاساتها وخامتها.",
      "At Toota we sell sets, pyjamas, dresses, T-shirts and school clothes in cotton, linen and knit.\nEvery piece has a page with its photos, sizes and fabric.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن المقاسات أو الألوان أو أي قطعة.", "Ask us about sizes, colours or any piece."),
  },
  faq: {
    line: L("المقاسات والطلبات.", "Sizes and orders."),
    items: [
      { question: L("كيف أختار المقاس المناسب؟", "How do I choose the right size?"), answer: L("المقاسات المتاحة في صفحة كل قطعة، ويمكنك سؤالنا قبل الطلب.", "Each piece's sizes are on its page, and you can ask us before you order.") },
      { question: L("كيف أعتني بالقطعة؟", "How do I care for a piece?"), answer: L("تجد طريقة العناية في صفحة كل منتج.", "Care instructions are on each product's page.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-pill") }, story: scene("story"), banner: scene("banner") },
};

const catalogue = demoStore({
  name: L("توتة", "Toota"),
  description: L("ملابس أطفال ومواليد: أطقم وبيجامات وفساتين وملابس للمدرسة بألوان هادئة.", "Children's and baby clothes: sets, pyjamas, dresses and school clothes in calm colours."),
  categories: [
    ["sets", "أطقم", "Sets", scene("tile-1")],
    ["pyjamas", "بيجامات", "Pyjamas", scene("tile-2")],
    ["dresses", "فساتين", "Dresses", scene("tile-3")],
    ["school", "تيشيرتات وملابس المدرسة", "Tees and school clothes", scene("tile-4")],
  ],
  // Newest first (the list order): the main grid shows the first four, two sets and two pyjamas. Best sellers
  // (`sold90`): the newborn set, the fleece pyjamas and the school polo and chinos (the library grid), none of the main
  // grid's. The 3rd category, the dresses in the home's carousel, holds none of those eight.
  products: [
    ["knit-cardigan-trousers-set", "sets", "طقم كارديجان وبنطال تريكو أصفر", "Butter knit cardigan and trousers set", P("knit-cardigan-trousers-set"), 950, { sold90: 120, isFeatured: true }],
    ["cotton-pyjamas-powder-blue", "pyjamas", "بيجامة قطن بأكمام طويلة سماوي", "Powder blue long-sleeve cotton pyjamas", P("cotton-pyjamas-powder-blue"), 560, { sold90: 110 }],
    ["linen-shirt-shorts-set", "sets", "طقم قميص وشورت كتان أخضر فاتح", "Sage linen shirt and shorts set", P("linen-shirt-shorts-set"), 850, { sold90: 100 }],
    ["short-pyjamas-sage", "pyjamas", "بيجامة قطن بشورت أخضر فاتح", "Sage short cotton pyjamas", P("short-pyjamas-sage"), 420, { sold90: 90 }],
    ["newborn-cotton-set", "sets", "طقم مواليد قطن وردي", "Blush cotton newborn set", P("newborn-cotton-set"), 650, { sold90: 520 }],
    ["fleece-pyjamas-oat", "pyjamas", "بيجامة فليس شتوية بيج", "Oat fleece winter pyjamas", P("fleece-pyjamas-oat"), 680, { sold90: 480 }],
    ["school-polo-navy", "school", "قميص بولو للمدرسة كحلي", "Navy school polo shirt", P("school-polo-navy"), 380, { sold90: 450 }],
    ["school-chinos-grey", "school", "بنطال قماش للمدرسة رمادي", "Grey school chino trousers", P("school-chinos-grey"), 450, { sold90: 400 }],
    ["cotton-tee-white", "school", "تيشيرت قطن أبيض", "White cotton T-shirt", P("cotton-tee-white"), 240, { sold90: 300 }],
    ["smocked-dress-blush", "dresses", "فستان قطن بأكمام منفوخة وردي", "Blush cotton puff-sleeve dress", P("smocked-dress-blush"), 720, { sold90: 200 }],
    ["linen-pinafore-butter", "dresses", "فستان كتان بحمّالات أصفر", "Butter linen pinafore dress", P("linen-pinafore-butter"), 780, { sold90: 180 }],
    ["knit-dress-oat", "dresses", "فستان تريكو بأكمام طويلة بيج", "Oat knit long-sleeve dress", P("knit-dress-oat"), 690, { sold90: 160 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
