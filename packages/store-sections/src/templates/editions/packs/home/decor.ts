/**
 * The home decor pack (niche editions, ROADMAP F-90): "Zawya", a small decor
 * studio of wall art and frames, vases and pottery, mirrors and clocks, and
 * candles and accents in warm terracotta and ivory. Data only; `rokn` draws
 * it.
 *
 * Photos: generated from `docs/systems/editions-photos.md` (received
 * 2026-11-15, checked by eye: no people, hands, lettering or logos; the
 * mirrors reflect only plain white), in the public `library-media` bucket,
 * `editions/decor/`: twelve white-background packshots named by slug and
 * eight scenes as `scene-<slot>`.
 *
 * Look: `rokn`, the niche's template (one template per niche). Its home
 * shows a list of six best sellers and a price finder (`custom.price-*`; the
 * bands' links stay the finder's own); no category rows, so three products
 * per category are enough. No `reviews`: a pack holds no invented buyer
 * quotes, and without them `rokn` leaves its quote out.
 */
import { L } from "../../../../designs/_kit";
import { demoStore, handle, phone } from "../../../library-template";
import { editionPhoto } from "../../media";
import type { Edition } from "../../types";

const NICHE = "decor";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Category tiles, 3:4, in the categories' order. */
const TILES = [scene("tile-1"), scene("tile-2"), scene("tile-3"), scene("tile-4")];

/** Demo contact details (kit, F-139e): a seller replaces them. */
const PHONE_AR = phone("٠١٠٠ ٠٠٠ ٠٠٠٠");
const PHONE_EN = "+20 100 000 0000";
const EMAIL = "hello@zawya.example";
const HANDLE = handle("@zawya");

export const DECOR: Edition = {
  niche: NICHE,
  looks: ["rokn"],
  priceBand: { min: 200, max: 2500 },
  // Square packshots on pure white: a square white stage shows each piece whole.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  demo: demoStore({
    name: L("زاوية", "Zawya"),
    description: L("ديكور بألوان الطين والعاج يكمّل كل ركن.", "Terracotta and ivory decor to finish every corner."),
    categories: [
      ["wall-art", "لوحات وإطارات", "Wall art & frames", TILES[0]!],
      ["vases", "فازات وفخار", "Vases & pottery", TILES[1]!],
      ["mirrors-clocks", "مرايا وساعات", "Mirrors & clocks", TILES[2]!],
      ["candles-accents", "شموع وإكسسوارات", "Candles & accents", TILES[3]!],
    ],
    products: [
      ["terracotta-amphora-vase", "vases", "فازة فخار طويلة", "Tall Terracotta Vase", P("terracotta-amphora-vase"), 650, { isFeatured: true, rating: 4.9, sold90: 188 }],
      ["rattan-sunburst-mirror", "mirrors-clocks", "مرآة خوص على شكل شمس", "Rattan Sunburst Mirror", P("rattan-sunburst-mirror"), 1250, { isFeatured: true, rating: 4.8, sold90: 142 }],
      ["abstract-canvas-print", "wall-art", "لوحة قماشية تجريدية", "Abstract Canvas Print", P("abstract-canvas-print"), 1450, { rating: 4.7, sold90: 96 }],
      ["ceramic-candle-holders", "candles-accents", "شمعدانان من الفخار بشموع", "Terracotta Candle Holders with Candles", P("ceramic-candle-holders"), 480, { rating: 4.8, sold90: 171 }],
      ["ivory-ribbed-vase", "vases", "فازة سيراميك عاجي مضلّعة", "Ivory Ribbed Vase", P("ivory-ribbed-vase"), 520, { rating: 4.7, sold90: 156 }],
      ["round-arched-mirror", "mirrors-clocks", "مرآة مقوّسة بإطار حديدي", "Arched Iron Mirror", P("round-arched-mirror"), 1850, { rating: 4.6, sold90: 73 }],
      ["desert-landscape-print", "wall-art", "لوحة صحراء بإطار خشبي", "Desert Landscape Print", P("desert-landscape-print"), 890, { rating: 4.6, sold90: 88 }],
      ["brass-ramadan-lantern", "candles-accents", "فانوس نحاس بزجاج ملوّن", "Brass Lantern with Coloured Glass", P("brass-ramadan-lantern"), 950, { rating: 4.9, sold90: 124 }],
      ["black-bud-vase-trio", "vases", "ثلاث فازات صغيرة سوداء", "Black Bud Vase Trio", P("black-bud-vase-trio"), 450, { rating: 4.5, sold90: 109 }],
      ["wood-wall-clock", "mirrors-clocks", "ساعة حائط من خشب الجوز", "Walnut Wall Clock", P("wood-wall-clock"), 690, { rating: 4.7, sold90: 92 }],
      ["black-frame-set", "wall-art", "طقم ٣ إطارات سوداء", "Black Frame Set of 3", P("black-frame-set"), 390, { rating: 4.5, sold90: 117 }],
      ["marble-decor-bowl", "candles-accents", "طبق رخام ديكور", "Marble Decor Bowl", P("marble-decor-bowl"), 560, { compareAtPrice: 650, rating: 4.6, sold90: 64 }],
    ],
  }),
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    tiles: TILES,
    // Drawn by no look today (`rokn` has no banner).
    banner: scene("banner"),
    // `rokn`'s about page.
    story: scene("story"),
  },
  copy: {
    announcement: [
      L("لوحات وفازات ومرايا وشموع", "Art, vases, mirrors and candles"),
      L("صور ومقاسات لكل قطعة", "Photos and sizes for every piece"),
      L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    ],
    hero: {
      alt: L("فانوس نحاسي مضاء بجوار فازة فخار وظل مشربية على الجدار", "A lit brass lantern beside a terracotta vase, a mashrabiya shadow on the wall"),
      eyebrow: L("ديكور البيت", "Home decor"),
      title: L("ديكور بألوان دافئة", "Decor in warm colours"),
      line: L("لوحات وفازات ومرايا وشموع بألوان الطين والعاج تتناسق معًا.", "Art, vases, mirrors and candles in terracotta and ivory that go together."),
      cta: L("تسوّق الديكور", "Shop decor"),
      // Kit (F-139e): three short tags, a second button and a small note.
      badges: [L("لوحات", "Wall art"), L("فازات", "Vases"), L("مرايا وشموع", "Mirrors and candles")],
      cta2: L("تواصل معنا", "Contact us"),
      note: L("مقاسات كل قطعة في صفحتها.", "Every piece's size is on its page."),
    },
    categories: {
      title: L("تسوّق حسب القسم", "Shop by category"),
      eyebrow: L("الأقسام", "Categories"),
      line: L("لوحات وفازات ومرايا وشموع.", "Wall art, vases, mirrors and candles."),
    },
    products: {
      primary: {
        eyebrow: L("الأكثر طلبًا", "Most ordered"),
        title: L("قطع مختارة", "Selected pieces"),
        line: L("قطع ديكور للمنزل أو للإهداء.", "Decor pieces for the home or as a gift."),
      },
    },
    story: {
      alt: L("ورشة فخار فيها رفوف فازات وعجلة خزّاف", "A pottery workshop with shelves of vases and a potter's wheel"),
      eyebrow: L("التنسيق", "Styling"),
      title: L("قطع تتناسق معًا", "Pieces that go together"),
      text: L("نختار كل قطعة لتتناسق مع البقية، لتنسّق ركنًا كاملًا من مكان واحد.", "Every piece is chosen to go with the rest, so you can finish a whole corner in one place."),
      cta: L("تسوّق الديكور", "Shop decor"),
    },
    trust: [
      { title: L("صور ومقاسات", "Photos and sizes"), line: L("لكل قطعة", "For every piece") },
      { title: L("تشكيلة متنوعة", "A full range"), line: L("لوحات وفازات ومرايا وشموع", "Art, vases, mirrors and candles") },
      { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
    newsletter: {
      title: L("أفكار لركن جديد", "Ideas for a new corner"),
      line: L("رسالة شهرية فيها القطع الجديدة وفكرة لتنسيق ركن.", "A monthly letter with new pieces and an idea for styling a corner."),
      eyebrow: L("نشرة زاوية", "The Zawya letter"),
      note: L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
      interests: [L("اللوحات", "Wall art"), L("الفازات", "Vases"), L("المرايا", "Mirrors"), L("الشموع", "Candles")],
    },
    about: {
      line: L("ستوديو ديكور صغير بألوان الطين والعاج.", "A small decor studio in terracotta and ivory."),
      alt: L("ورشة فخار فيها رفوف فازات وعجلة خزّاف", "A pottery workshop with shelves of vases and a potter's wheel"),
      eyebrow: L("حكايتنا", "Our story"),
      title: L("قطع مختارة تتناسق معًا", "Pieces chosen to go together"),
      text: L(
        "نختار كل لوحة وفازة ومرآة لتتناسق مع البقية، بألوان الطين والعاج.",
        "We choose every print, vase and mirror to go with the rest, in terracotta and ivory.",
      ),
      more: L("ولأي سؤال عن القطع، تواصل معنا.", "For any question about our pieces, contact us."),
      cta: L("تسوّق الديكور", "Shop decor"),
    },
    contact: {
      title: L("تواصل معنا", "Contact us"),
      line: L("اسألنا عن أي قطعة أو عن تنسيق ركن.", "Ask us about any piece or styling a corner."),
      heading: L("اسأل عن قطعة أو هدية", "Ask about a piece or a gift"),
      // Demo values (kit): a seller replaces them.
      phone: L(PHONE_AR, PHONE_EN),
      email: L(handle(EMAIL), EMAIL),
      address: L("الزمالك، القاهرة", "Zamalek, Cairo"),
      hours: L("السبت إلى الخميس، ١٠ ص – ٨ م", "Saturday to Thursday, 10am to 8pm"),
    },
    faq: {
      line: L("القطع والمقاسات وطريقة الطلب.", "Pieces, sizes and ordering."),
      question: L("كيف أعرف مقاس القطعة؟", "How do I know a piece's size?"),
      answer: L("مقاسات كل قطعة بالسنتيمتر مذكورة في صفحتها.", "Each piece's measurements in centimetres are on its page."),
      items: [
        { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف القطع إلى السلة، ثم أكمل بيانات الطلب.", "Add pieces to your cart, then complete your order details.") },
        { question: L("أين أجد مقاس القطعة؟", "Where do I find a piece's size?"), answer: L("مقاسات كل قطعة بالسنتيمتر مذكورة في صفحتها.", "Each piece's measurements in centimetres are on its page.") },
        { question: L("هل تتناسق القطع معًا؟", "Do the pieces go together?"), answer: L("نعم، نختارها بألوان الطين والعاج لتتناسق معًا.", "Yes, we choose them in terracotta and ivory to go together.") },
        { question: L("كم تكلفة الشحن ومدته؟", "What are the shipping cost and time?"), answer: L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout.") },
        { question: L("هل يمكنني إرجاع قطعة؟", "Can I return a piece?"), answer: L("راجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "See the exchange and return policy page.") },
      ],
    },
    // Kit (F-139e): two more hero slides (photos derived: the story photo, then the banner photo).
    slides: [
      {
        alt: L("ورشة فخار فيها عجلة خزّاف وفازات تجف على الرفوف", "A pottery studio with a wheel and vases drying on shelves"),
        eyebrow: L("الفخار", "Pottery"),
        title: L("فازات وفخار بألوان الطين", "Vases and pottery in terracotta"),
        line: L("قطع بأحجام مختلفة لكل رف وطاولة.", "Pieces in different sizes for every shelf and table."),
        cta: L("تسوّق الفازات", "Shop vases"),
      },
      {
        alt: L("رف جصّي طويل عليه فخار وزهور مجففة", "A long plaster shelf with pottery and dried flowers"),
        eyebrow: L("التنسيق", "Styling"),
        title: L("قطع تتناسق معًا", "Pieces that go together"),
        line: L("لوحات وفازات ومرايا وشموع بألوان الطين والعاج.", "Art, vases, mirrors and candles in terracotta and ivory."),
        cta: L("كل المنتجات", "All products"),
      },
    ],
    // Kit: the wide banner (`photos.banner`).
    banner: {
      alt: L("رف جصّي طويل عليه فخار وزهور مجففة بمسافات متساوية", "A long plaster shelf with pottery and dried flowers spaced along it"),
      eyebrow: L("ديكور البيت", "Home decor"),
      title: L("ديكور بألوان الطين والعاج", "Decor in terracotta and ivory"),
      line: L("قطع مختارة لتنسيق ركن كامل.", "Chosen pieces to style a whole corner."),
      cta: L("تسوّق الآن", "Shop now"),
    },
    // Kit: four points, one per category (photos derived: the tiles, in order).
    features: {
      eyebrow: L("ما نقدّمه", "What we carry"),
      title: L("ديكور لكل ركن", "Decor for every corner"),
      line: L("للجدران والرفوف والطاولات.", "For walls, shelves and tables."),
      items: [
        { title: L("لوحات وإطارات", "Wall art and frames"), line: L("لوحات بأحجام مختلفة.", "Prints in different sizes."), alt: L("لوحة تجريدية فوق كونسول منخفض", "An abstract canvas above a low console") },
        { title: L("فازات وفخار", "Vases and pottery"), line: L("فازات بأطوال وألوان مختلفة.", "Vases in different heights and colours."), alt: L("فازات بأطوال مختلفة وعشب مجفف على رف جصّي", "Vases of different heights with dried grass on a plaster shelf") },
        { title: L("مرايا وساعات", "Mirrors and clocks"), line: L("مرايا وساعات حائط.", "Mirrors and wall clocks."), alt: L("مرآة من الخوص وساعة حائط فوق كرسي من الخيزران", "A rattan mirror and a wall clock above a cane chair") },
        { title: L("شموع وإكسسوارات", "Candles and accents"), line: L("فوانيس وشموع وحوامل.", "Lanterns, candles and holders."), alt: L("فوانيس وحوامل شموع على صينية خشبية", "Lanterns and candle holders on a wooden tray") },
      ],
    },
    // Kit: the photo wall (photos derived: the tiles, then the story photo).
    lookbook: { handle: L(HANDLE, HANDLE), line: L("صور من تشكيلتنا", "Photos from our range") },
    // Kit: the heading over the promises.
    promises: { title: L("قبل أن تطلب", "Before you order"), line: L("صور ومقاسات واضحة لكل قطعة.", "Clear photos and sizes for every piece.") },
    // The store's line (on `rokn`, the header's line under the store name).
    footer: { line: L("ديكور يكمّل كل ركن", "Decor that finishes every corner") },
    labels: {
      // The label of the link to the best sellers (on `rokn`: header, the hero's second button).
      best: L("الأكثر طلبًا", "Most ordered"),
      // The about page's name (on `rokn`: header, footer, page title).
      about: L("عن زاوية", "About Zawya"),
    },
    custom: {
      // `rokn` (optional): the price finder's title and three bands.
      "price-title": L("حسب ميزانيتك", "Shop by budget"),
      "price-band-1": L("أقل من ٦٠٠", "Under 600"),
      "price-band-2": L("٦٠٠ – ١٬٥٠٠", "600 – 1,500"),
      "price-band-3": L("أكثر من ١٬٥٠٠", "Over 1,500"),
    },
  },
  productPage: { copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("يتناسق معها", "Goes well with") } },
};
