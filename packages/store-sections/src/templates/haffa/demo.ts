/**
 * Haffa's demo store and its own content (`haffa`, an alternate template of
 * the pants-jeans niche for jeans and trousers; it takes no pack): Nila, a
 * shop of slim, straight and wide-leg jeans, cargo trousers and chinos.
 *
 * Photos: NOT MADE YET (Codex was out of usage on 2026-12-16). The brief and
 * the prompt are ready in `.editions-inbox/16-alternates/haffa/codex/`
 * (`codex-prompt.md`, entry in `docs/systems/editions-photos.md`), with the
 * theme's palette (light-wash denim, bleached denim, selvedge green, raw
 * indigo, copper) and the fashion bar: trousers folded in stacks, laid flat or
 * hanging from flat wooden hangers; no people, mannequins or body forms, no
 * labels, patches with writing or text. They go to library-media
 * `editions/pants-jeans-haffa/` (not shared with Alwan's photos): twelve
 * square 1:1 packshots on white, each pair laid flat at full length from the
 * front (three per category, the theme's product stage, so the cut shows),
 * a tall column of folded jeans by wash (`scene-hero`, the hero's photo, 4:5),
 * the four category tiles (`scene-tile-1` … `-4`, 1:1), the denim wall of
 * folded jeans in wooden cubbies (`scene-banner`, 4:5, the inset banner), a
 * cutting table with a roll of selvedge denim (`scene-story`, 4:5, the About
 * page) and turned-up hems showing the selvedge thread (`scene-newsletter`,
 * 16:9, the newsletter). No photo is used twice on the home.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the cuts, washes, fabrics and sizes only; never the body; no quality
 * claims, no delivery, returns, ratings, counts or urgency. `sold90` only
 * orders the best sellers; it is never shown. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

/** The library-media folder of this theme's photos: the niche, then the theme (an alternate never shares the primary's). */
export const PHOTOS = "pants-jeans-haffa";
const P = (slug: string) => editionPhoto(PHOTOS, slug);
const scene = (slot: string) => editionPhoto(PHOTOS, `scene-${slot}`);

/** The shop's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("جينز وبناطيل كارجو وتشينو بكل القصّات", "Jeans, cargo trousers and chinos in every cut"),
    L("مقاس الخصر والطول في صفحة كل منتج", "Waist and length sizes on every product page"),
    L("تواصل معنا لأي سؤال عن المقاس", "Contact us with any question about sizes"),
  ],
  hero: {
    alt: L("عمود من الجينز المطوي بدرجات غسيل من الأزرق الفاتح إلى النيلي الداكن على رف خشبي", "A column of folded jeans in washes from light blue to dark indigo on a wooden shelf"),
    title: L("جينز بكل القصّات", "Jeans in every cut"),
    line: L("ضيّق ومستقيم وواسع، وبناطيل كارجو وتشينو، بدرجات غسيل من الفاتح إلى الداكن.", "Slim, straight and wide jeans, plus cargo trousers and chinos, in washes from light to dark."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: { title: L("تسوّق حسب القصّة", "Shop by cut") },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث القطع في المتجر.", "The newest pieces in the shop."),
    },
  },
  // The inset banner over the denim wall (the kit's banner slots).
  banner: {
    alt: L("رفوف خشبية مقسّمة عليها جينز مطوي مرتّب حسب درجة الغسيل", "Wooden cubby shelves holding folded jeans sorted by wash"),
    title: L("كل غسيل في مكانه", "Every wash in its place"),
    line: L("من الأزرق الفاتح إلى النيلي الخام والأسود، ولكل قطعة صورها ومقاساتها.", "From light blue to raw indigo and black, each pair with its photos and sizes."),
    cta: L("كل المنتجات", "All products"),
  },
  // The About page's photo and words (the kit's story slots feed its photo).
  story: {
    alt: L("طاولة قص عليها لفة قماش جينز تظهر حافّتها بخيط أخضر، وشريط قياس وأزرار نحاسية", "A cutting table with a roll of denim showing its green-thread selvedge, a tape measure and copper buttons"),
    title: L("القصّة قبل كل شيء", "The cut comes first"),
    text: L("نصف كل بنطلون بقصّته وخامته ومقاساته.", "We describe every pair by its cut, fabric and sizes."),
    cta: L("من نحن", "About us"),
  },
  newsletter: {
    title: L("قصّات جديدة في المتجر", "New cuts in the shop"),
    line: L("رسالة عن القصّات ودرجات الغسيل الجديدة.", "A letter about new cuts and washes."),
  },
  footer: { line: L("نيلة: جينز وبناطيل كارجو وتشينو بكل القصّات.", "Nila: jeans, cargo trousers and chinos in every cut.") },
  about: {
    line: L("متجر جينز وبناطيل.", "A shop of jeans and trousers."),
    alt: L("لفة قماش جينز على طاولة قص تظهر حافّتها بخيط أخضر", "A roll of denim on a cutting table showing its green-thread selvedge"),
    title: L("جينز وبناطيل بكل القصّات", "Jeans and trousers in every cut"),
    text: L(
      "في نيلة نبيع الجينز بقصّاته الضيّقة والمستقيمة والواسعة، وبناطيل الكارجو والتشينو.\nولكل قطعة صفحة بصورها ومقاس الخصر والطول وخامتها.",
      "At Nila we sell slim, straight and wide-leg jeans, plus cargo trousers and chinos.\nEvery pair has a page with its photos, waist and length sizes, and fabric.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن المقاسات أو القصّات أو أي قطعة.", "Ask us about sizes, cuts or any pair."),
  },
  faq: {
    line: L("المقاسات والقصّات والطلبات.", "Sizes, cuts and orders."),
    items: [
      { question: L("كيف أختار المقاس؟", "How do I choose my size?"), answer: L("مقاس الخصر والطول في صفحة كل منتج، ويمكنك سؤالنا قبل الطلب.", "Waist and length sizes are on each product page, and you can ask us before you order.") },
      { question: L("ما الفرق بين القصّات؟", "What is the difference between the cuts?"), answer: L("الضيّق يضيق حتى طرف البنطلون، والمستقيم بعرض واحد حتى الأسفل، والواسع يتسع حتى الأسفل.", "Slim narrows to the hem, straight keeps one width down to the hem, and wide widens to the hem.") },
      { question: L("ما خامة كل قطعة؟", "What is each pair made of?"), answer: L("تجد الخامة وطريقة العناية في صفحة كل منتج.", "Fabric and care are on each product's page.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
    ],
  },
  custom: {
    // The hero's green cell.
    "hero-note": L("أربع قصّات", "Four cuts"),
    "hero-note-line": L("ضيّق ومستقيم وواسع وكارجو", "Slim, straight, wide and cargo"),
    // The newsletter photo's description.
    "newsletter-alt": L("أطراف بناطيل جينز مثنية يظهر عليها خيط حافة القماش الأخضر", "Turned-up jeans hems showing the selvedge edge and its green thread"),
  },
  // The hero draws one photo (no phone crop): `tall` is the same file and is never bound.
  photos: { hero: { wide: scene("hero"), tall: scene("hero") }, story: scene("story"), banner: scene("banner"), custom: { newsletter: scene("newsletter") } },
};

const catalogue = demoStore({
  name: L("نيلة", "Nila"),
  description: L("جينز ضيّق ومستقيم وواسع، وبناطيل كارجو وتشينو.", "Slim, straight and wide-leg jeans, plus cargo trousers and chinos."),
  categories: [
    ["slim", "جينز ضيّق", "Slim jeans", scene("tile-1")],
    ["straight", "جينز مستقيم", "Straight jeans", scene("tile-2")],
    ["wide", "بناطيل واسعة", "Wide-leg trousers", scene("tile-3")],
    ["cargo-chinos", "كارجو وتشينو", "Cargo and chinos", scene("tile-4")],
  ],
  // Newest first (the list order): the main grid shows the first four, one of each category. The cut chart shows the
  // dearest of each category: the dark indigo slim, the raw indigo straight, the indigo wide-leg jeans and the olive
  // cargo, none of the newest four. Best sellers (`sold90`): the black slim, grey straight, light wide-leg jeans and
  // the black cargo (the library grid), none of those eight. The hero's featured pair is the black slim jeans.
  products: [
    ["mid-blue-slim-jeans", "slim", "جينز ضيّق أزرق متوسط", "Mid blue slim jeans", P("mid-blue-slim-jeans"), 950, { sold90: 60 }],
    ["light-wash-straight-jeans", "straight", "جينز مستقيم بغسيل فاتح", "Light wash straight jeans", P("light-wash-straight-jeans"), 980, { sold90: 70 }],
    ["ecru-wide-trousers", "wide", "بنطلون قطن واسع بلون الكتان الخام", "Ecru cotton wide-leg trousers", P("ecru-wide-trousers"), 1050, { sold90: 50 }],
    ["sand-chinos", "cargo-chinos", "بنطلون تشينو رملي", "Sand chinos", P("sand-chinos"), 850, { sold90: 80 }],
    ["dark-indigo-slim-jeans", "slim", "جينز ضيّق نيلي داكن", "Dark indigo slim jeans", P("dark-indigo-slim-jeans"), 1250, { sold90: 100 }],
    ["raw-indigo-straight-jeans", "straight", "جينز مستقيم نيلي خام", "Raw indigo straight jeans", P("raw-indigo-straight-jeans"), 1350, { sold90: 110 }],
    ["indigo-wide-leg-jeans", "wide", "جينز واسع نيلي", "Indigo wide-leg jeans", P("indigo-wide-leg-jeans"), 1290, { sold90: 105 }],
    ["olive-cargo-trousers", "cargo-chinos", "بنطلون كارجو زيتي بجيوب جانبية", "Olive cargo trousers with side pockets", P("olive-cargo-trousers"), 1150, { sold90: 95 }],
    ["black-slim-jeans", "slim", "جينز ضيّق أسود", "Black slim jeans", P("black-slim-jeans"), 1100, { sold90: 600, isFeatured: true }],
    ["grey-straight-jeans", "straight", "جينز مستقيم رمادي", "Grey straight jeans", P("grey-straight-jeans"), 1050, { sold90: 520 }],
    ["light-wide-leg-jeans", "wide", "جينز واسع أزرق فاتح", "Light blue wide-leg jeans", P("light-wide-leg-jeans"), 1150, { sold90: 480 }],
    ["black-cargo-trousers", "cargo-chinos", "بنطلون كارجو أسود", "Black cargo trousers", P("black-cargo-trousers"), 1100, { sold90: 440 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
