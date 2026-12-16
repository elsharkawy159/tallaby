/**
 * Sibgha's demo store and its own content (`sibgha`, an alternate template of
 * the t-shirts niche; it takes no pack): Fadfad, a shop of plain oversized
 * T-shirts, hoodies, sweatshirts and sweatpants in solid colours.
 *
 * Photos: generated with Codex on 2026-12-16 from the theme's brief
 * (`.editions-inbox/16-alternates/sibgha/codex/photo-brief.md`, for
 * `docs/systems/editions-photos.md`), with the theme's palette (heather grey,
 * concrete, plywood and oak, ink, and the garments' own colourways) and the
 * fashion bar: plain garments only (no prints, text, logos or tags), as flat
 * lays, folded stacks or on wooden hangers along a rail; no people,
 * mannequins or body forms. Every image checked by eye. In library-media
 * `editions/tshirts-sibgha/` (not shared with Streetwear's `tshirts` photos):
 * twelve 1:1 flat-lay packshots on white (three per category, each trimmed and
 * set at one size), the rail of hoodies in a concrete studio
 * (`scene-hero-wide`, and its phone crop `scene-hero-tall`), the four category
 * tiles (`scene-tile-1` … `-4`, 3:4), the wall of cubbies by colour
 * (`scene-banner`, 21:9, the colour wall) and the folded grey hoodie on a
 * stool (`scene-story`, 4:5; also the About page's photo). No photo is used
 * twice on the home.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the garments, cuts, colours and the catalogue only; no fabric weight
 * or quality claims, no delivery, returns, ratings, counts or urgency (no
 * "limited", no drop dates). `sold90` only orders the best sellers; it is never
 * shown. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

/** The library-media folder of this theme's photos: the niche, then the theme (an alternate never shares the primary's). */
export const PHOTOS = "tshirts-sibgha";
const P = (slug: string) => editionPhoto(PHOTOS, slug);
const scene = (slot: string) => editionPhoto(PHOTOS, `scene-${slot}`);

/** Fadfad's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("تيشيرتات وهودي وسويت شيرت بألوان سادة", "T-shirts, hoodies and sweatshirts in solid colours"),
    L("المقاسات في صفحة كل منتج", "Sizes on every product page"),
    L("تواصل معنا لأي سؤال عن المقاس", "Contact us with any question about sizes"),
  ],
  hero: {
    alt: L("علاقة طويلة في ستوديو من الخرسانة عليها هودي وتيشيرتات بألوان سادة على شمّاعات خشبية", "A long rail in a concrete studio with hoodies and T-shirts in solid colours on wooden hangers"),
    eyebrow: L("أساسيات يومية", "Everyday basics"),
    title: L("ملابس واسعة بألوان سادة", "Oversized basics in solid colours"),
    line: L("تيشيرتات وهودي وسويت شيرت وبناطيل رياضية بقصّات واسعة.", "T-shirts, hoodies, sweatshirts and sweatpants in wide, easy cuts."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("اختر القطعة التي تبحث عنها.", "Pick the piece you are after."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القطع في المتجر.", "The newest pieces in the shop."),
    },
  },
  // The colour wall (the kit's banner slots).
  banner: {
    alt: L("رفوف خشبية على حائط من الخرسانة، في كل رف تيشيرتات مطوية بلون واحد", "Plywood cubbies on a concrete wall, each holding folded T-shirts of one colour"),
    eyebrow: L("ألوان سادة", "Solid colours"),
    title: L("تسوّق حسب اللون", "Shop by colour"),
    line: L("اختر لونًا لترى القطع التي تأتي به.", "Pick a colour to see the pieces that come in it."),
    cta: L("كل المنتجات", "All products"),
  },
  story: {
    alt: L("هودي رمادي مطوي على كرسي خشبي بجانب حائط من الخرسانة", "A grey hoodie folded on a wooden stool by a concrete wall"),
    eyebrow: L("الخامة والقصّة", "Fabric and cut"),
    title: L("قطع سادة بقصّات واسعة", "Plain pieces, cut wide"),
    text: L(
      "الخامة والمقاسات وطريقة العناية في صفحة كل منتج، لتختار القطعة والمقاس قبل الطلب.",
      "Fabric, sizes and care are on every product page, so you can pick the piece and the size before you order.",
    ),
    cta: L("تصفّح المنتجات", "Browse products"),
  },
  newsletter: {
    title: L("جديد المتجر", "New in the shop"),
    line: L("رسالة عن القطع والألوان الجديدة في المتجر.", "A letter about new pieces and colours in the shop."),
  },
  footer: { line: L("فضفاض: تيشيرتات وهودي وسويت شيرت وبناطيل رياضية بقصّات واسعة.", "Fadfad: oversized T-shirts, hoodies, sweatshirts and sweatpants.") },
  about: {
    line: L("متجر ملابس واسعة بألوان سادة.", "A shop of oversized basics in solid colours."),
    alt: L("هودي رمادي مطوي على كرسي خشبي", "A grey hoodie folded on a wooden stool"),
    title: L("ملابس يومية بقصّات واسعة", "Everyday clothes, cut wide"),
    text: L(
      "في فضفاض نبيع تيشيرتات وهودي وسويت شيرت وبناطيل رياضية بقصّات واسعة وألوان سادة.\nولكل قطعة صفحة بصورها ومقاساتها وخامتها.",
      "At Fadfad we sell T-shirts, hoodies, sweatshirts and sweatpants in wide cuts and solid colours.\nEvery piece has a page with its photos, sizes and fabric.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن المقاسات أو الألوان أو أي قطعة.", "Ask us about sizes, colours or any piece."),
  },
  faq: {
    line: L("المقاسات والطلبات.", "Sizes and orders."),
    items: [
      { question: L("كيف أختار المقاس في القصّة الواسعة؟", "How do I choose my size in a wide cut?"), answer: L("المقاسات المتاحة في صفحة كل قطعة، ويمكنك سؤالنا قبل الطلب.", "Each piece's sizes are on its page, and you can ask us before you order.") },
      { question: L("كيف أعتني بالقطعة؟", "How do I care for a piece?"), answer: L("تجد طريقة العناية في صفحة كل منتج.", "Care instructions are on each product's page.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-tall") }, story: scene("story"), banner: scene("banner") },
};

const catalogue = demoStore({
  name: L("فضفاض", "Fadfad"),
  description: L("تيشيرتات وهودي وسويت شيرت وبناطيل رياضية بقصّات واسعة وألوان سادة.", "Oversized T-shirts, hoodies, sweatshirts and sweatpants in solid colours."),
  categories: [
    ["tshirts", "تيشيرتات واسعة", "Oversized T-shirts", scene("tile-1")],
    ["hoodies", "هودي", "Hoodies", scene("tile-2")],
    ["sweatshirts", "سويت شيرت", "Sweatshirts", scene("tile-3")],
    ["sweatpants", "بناطيل رياضية", "Sweatpants", scene("tile-4")],
  ],
  // Newest first (the list order): the drop shows the first four, one colour each from the first three categories.
  // Best sellers (`sold90`): the black, white and grey basics and the zip hoodie (the library grid), none of the
  // drop's. The 4th category, the sweatpants in the home's carousel, holds none of those eight.
  products: [
    ["oversized-tee-violet", "tshirts", "تيشيرت قطن واسع بنفسجي", "Violet oversized cotton T-shirt", P("oversized-tee-violet"), 480, { sold90: 350, isFeatured: true }],
    ["hoodie-olive", "hoodies", "هودي واسع زيتي", "Olive oversized hoodie", P("hoodie-olive"), 950, { sold90: 330 }],
    ["sweatshirt-burnt-orange", "sweatshirts", "سويت شيرت برتقالي برقبة دائرية", "Burnt orange crewneck sweatshirt", P("sweatshirt-burnt-orange"), 800, { sold90: 310 }],
    ["half-zip-sweatshirt-sage", "sweatshirts", "سويت شيرت أخضر فاتح بنصف سحّاب", "Sage half-zip sweatshirt", P("half-zip-sweatshirt-sage"), 850, { sold90: 150 }],
    ["oversized-tee-black", "tshirts", "تيشيرت قطن واسع أسود", "Black oversized cotton T-shirt", P("oversized-tee-black"), 450, { sold90: 620 }],
    ["oversized-tee-white", "tshirts", "تيشيرت قطن واسع أبيض", "White oversized cotton T-shirt", P("oversized-tee-white"), 450, { sold90: 540 }],
    ["hoodie-heather-grey", "hoodies", "هودي واسع رمادي", "Heather grey oversized hoodie", P("hoodie-heather-grey"), 950, { sold90: 480 }],
    ["zip-hoodie-black", "hoodies", "هودي بسحّاب أسود", "Black zip hoodie", P("zip-hoodie-black"), 1050, { sold90: 400 }],
    ["sweatshirt-cream", "sweatshirts", "سويت شيرت كريمي برقبة دائرية", "Cream crewneck sweatshirt", P("sweatshirt-cream"), 800, { sold90: 100 }],
    ["joggers-heather-grey", "sweatpants", "بنطال رياضي رمادي بحواف مطاطية", "Heather grey joggers", P("joggers-heather-grey"), 650, { sold90: 280 }],
    ["wide-sweatpants-black", "sweatpants", "بنطال رياضي واسع أسود", "Black wide-leg sweatpants", P("wide-sweatpants-black"), 700, { sold90: 240 }],
    ["cargo-joggers-sand", "sweatpants", "بنطال رياضي بيج بجيوب جانبية", "Sand cargo joggers", P("cargo-joggers-sand"), 750, { sold90: 200 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
