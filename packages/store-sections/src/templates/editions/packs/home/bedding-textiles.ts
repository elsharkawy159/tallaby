/**
 * The bedding and textiles pack (niche editions, ROADMAP F-90): "Nisma", a
 * home textiles shop of cotton and linen sheet sets, duvets and throws,
 * pillows and towels, and curtains and rugs. Data only; `mafrash` draws it.
 *
 * Photos: generated from `docs/systems/editions-photos.md` (received
 * 2026-11-15, checked by eye: no people, hands, labels, lettering or logos),
 * in the public `library-media` bucket, `editions/bedding-textiles/`:
 * twelve white-background packshots named by slug and eight scenes as
 * `scene-<slot>`.
 *
 * Look: `mafrash`, the niche's template (one template per niche). Its home
 * shows a rail of the newest products, so the product order is newest
 * first; no category rows, so three products per category are enough. No
 * `reviews`: a pack holds no invented buyer quotes, and without them
 * `mafrash` leaves its reviews wall out.
 */
import { L } from "../../../../designs/_kit";
import { demoStore, handle, phone } from "../../../library-template";
import { editionPhoto } from "../../media";
import type { Edition } from "../../types";

const NICHE = "bedding-textiles";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);
const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

/** Category tiles, 3:4, in the categories' order. */
const TILES = [scene("tile-1"), scene("tile-2"), scene("tile-3"), scene("tile-4")];

/** Demo contact details (kit, F-139e): a seller replaces them. */
const PHONE_AR = phone("٠١٠٠ ٠٠٠ ٠٠٠٠");
const PHONE_EN = "+20 100 000 0000";
const EMAIL = "hello@nisma.example";
const HANDLE = handle("@nisma");

export const BEDDING_TEXTILES: Edition = {
  niche: NICHE,
  looks: ["mafrash"],
  priceBand: { min: 150, max: 3000 },
  // Square packshots on pure white: a square white stage shows each piece whole.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  demo: demoStore({
    name: L("نسمة", "Nisma"),
    description: L("ملاءات وألحفة ومفروشات من القطن والكتان.", "Cotton and linen sheets, duvets and textiles."),
    categories: [
      ["sheets", "ملاءات وأطقم", "Sheets & sets", TILES[0]!],
      ["duvets", "ألحفة وبطاطين", "Duvets & blankets", TILES[1]!],
      ["pillows-towels", "وسائد ومناشف", "Pillows & towels", TILES[2]!],
      ["curtains-rugs", "ستائر وسجاد", "Curtains & rugs", TILES[3]!],
    ],
    // Newest first: `mafrash`'s rail shows the newest.
    products: [
      ["sand-linen-duvet-cover", "sheets", "طقم غطاء لحاف كتان رملي", "Sand Linen Duvet Cover Set", P("sand-linen-duvet-cover"), 1650, { isFeatured: true, rating: 4.8, sold90: 132 }],
      ["sage-knit-throw", "duvets", "بطانية تريكو خضراء فاتحة", "Sage Chunky Knit Throw", P("sage-knit-throw"), 890, { rating: 4.7, sold90: 96 }],
      ["linen-cushion-cover", "pillows-towels", "غطاء وسادة كتان رملي", "Sand Linen Cushion", P("linen-cushion-cover"), 320, { rating: 4.6, sold90: 141 }],
      ["sheer-white-curtain", "curtains-rugs", "ستارة شيفون بيضاء", "Sheer White Curtain Panel", P("sheer-white-curtain"), 650, { rating: 4.6, sold90: 87 }],
      ["white-cotton-sheet-set", "sheets", "طقم ملايات قطن أبيض", "White Cotton Sheet Set", P("white-cotton-sheet-set"), 1250, { isFeatured: true, rating: 4.9, sold90: 214 }],
      ["white-quilted-duvet", "duvets", "لحاف مبطّن أبيض", "White Quilted Duvet", P("white-quilted-duvet"), 1450, { rating: 4.8, sold90: 158 }],
      ["white-towel-stack", "pillows-towels", "طقم ٣ مناشف قطن بيضاء", "White Cotton Towel Set of 3", P("white-towel-stack"), 590, { rating: 4.7, sold90: 176 }],
      ["blackout-curtain-blue", "curtains-rugs", "ستارة معتمة زرقاء فاتحة", "Dusty Blue Blackout Curtain", P("blackout-curtain-blue"), 790, { rating: 4.5, sold90: 74 }],
      ["dusty-blue-sheet-set", "sheets", "طقم ملايات بيركال أزرق فاتح", "Dusty Blue Percale Sheet Set", P("dusty-blue-sheet-set"), 1150, { rating: 4.7, sold90: 119 }],
      ["grey-fleece-blanket", "duvets", "بطانية فليس رمادية", "Grey Fleece Blanket", P("grey-fleece-blanket"), 450, { rating: 4.6, sold90: 133 }],
      ["white-bed-pillow", "pillows-towels", "وسادة سرير بيضاء", "White Bed Pillow", P("white-bed-pillow"), 290, { rating: 4.7, sold90: 202 }],
      ["jute-round-rug", "curtains-rugs", "سجادة جوت دائرية", "Round Jute Rug", P("jute-round-rug"), 990, { compareAtPrice: 1150, rating: 4.6, sold90: 68 }],
    ],
  }),
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    tiles: TILES,
    // Drawn by no look today (`mafrash` has no banner).
    banner: scene("banner"),
    // `mafrash`'s about page.
    story: scene("story"),
  },
  copy: {
    announcement: [
      L("ملاءات وألحفة ومفروشات", "Sheets, duvets and textiles"),
      L("المقاسات والخامات واضحة لكل منتج", "Clear sizes and fabrics for every product"),
      L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    ],
    nav: [{ label: L("الملاءات", "Sheets"), href: search("ملايات") }],
    hero: {
      alt: L("ملاءات مطوية بالأبيض والأزرق الفاتح والرملي والأخضر على كرسي خشبي", "Folded white, blue, sand and sage sheets on a wooden stool"),
      eyebrow: L("قطن وكتان", "Cotton and linen"),
      title: L("ملاءات وألحفة من القطن والكتان", "Cotton and linen bedding"),
      line: L("ملاءات وألحفة ووسائد بألوان هادئة.", "Sheets, duvets and pillows in quiet colours."),
      cta: L("تسوّق الملاءات", "Shop sheets"),
      // Kit (F-139e): three short tags, a second button and a small note.
      badges: [L("قطن", "Cotton"), L("كتان", "Linen"), L("ألوان هادئة", "Quiet colours")],
      cta2: L("تواصل معنا", "Contact us"),
      note: L("المقاس والخامة في صفحة كل منتج.", "Size and fabric on every product page."),
    },
    categories: {
      title: L("تسوّق حسب القسم", "Shop by category"),
      eyebrow: L("الأقسام", "Categories"),
      line: L("ملاءات وألحفة ووسائد ومناشف وستائر.", "Sheets, duvets, pillows, towels and curtains."),
    },
    products: {
      primary: {
        eyebrow: L("وصل حديثًا", "New in"),
        title: L("ألوان الموسم", "This season's colours"),
        line: L("أحدث الملايات والمفروشات.", "The newest sheets and textiles."),
      },
    },
    story: {
      alt: L("ورشة فيها لفائف قماش كتان وماكينة خياطة وملاءات مطوية", "A workshop with linen rolls, a sewing machine and folded sheets"),
      eyebrow: L("الخامات", "The fabrics"),
      title: L("قطن وكتان مختار", "Chosen cotton and linen"),
      text: L("نختار القطن والكتان بعناية، ونذكر خامة كل قطعة ومقاسها في صفحتها.", "We choose cotton and linen with care, and list each piece's fabric and size on its page."),
      cta: L("تسوّق الملاءات", "Shop sheets"),
    },
    trust: [
      { title: L("قطن وكتان", "Cotton and linen"), line: L("خامات طبيعية", "Natural fabrics") },
      { title: L("مقاسات واضحة", "Clear sizes"), line: L("تفاصيل ومقاسات واضحة لكل قطعة", "Clear details and sizes for every piece") },
      { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
    newsletter: {
      title: L("ألوان جديدة كل موسم", "New colours every season"),
      line: L("تعرّف على الألوان الجديدة أولًا، مع نصائح لغسل القطن والكتان.", "Hear about new colours first, plus tips for washing cotton and linen."),
      eyebrow: L("نشرة نسمة", "The Nisma letter"),
      note: L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
      interests: [L("الملاءات", "Sheets"), L("الألحفة", "Duvets"), L("المناشف", "Towels"), L("الستائر", "Curtains")],
    },
    about: {
      line: L("ملاءات ومفروشات من القطن والكتان.", "Cotton and linen sheets and textiles."),
      alt: L("ورشة فيها لفائف قماش كتان وماكينة خياطة وملاءات مطوية", "A workshop with linen rolls, a sewing machine and folded sheets"),
      eyebrow: L("حكايتنا", "Our story"),
      title: L("مفروشات قطن وكتان", "Cotton and linen textiles"),
      text: L(
        "نسمة متجر للملاءات والألحفة والوسائد والمناشف والستائر. نختار القطن والكتان بعناية، ونذكر خامة كل قطعة ومقاسها وطريقة غسلها.",
        "Nisma sells sheets, duvets, pillows, towels and curtains. We choose cotton and linen with care, and list each piece's fabric, size and washing care.",
      ),
      more: L("ولأي سؤال عن المقاس أو الخامة، تواصل معنا.", "For any question about size or fabric, contact us."),
      cta: L("تسوّق المفروشات", "Shop textiles"),
    },
    contact: {
      title: L("تواصل معنا", "Contact us"),
      line: L("اسألنا عن المقاسات والألوان والخامات.", "Ask us about sizes, colours and fabrics."),
      heading: L("اسأل عن مقاسات السرير", "Ask about bed sizes"),
      // Demo values (kit): a seller replaces them.
      phone: L(PHONE_AR, PHONE_EN),
      email: L(handle(EMAIL), EMAIL),
      address: L("مدينة نصر، القاهرة", "Nasr City, Cairo"),
      hours: L("السبت إلى الخميس، ١٠ ص – ٨ م", "Saturday to Thursday, 10am to 8pm"),
    },
    faq: {
      line: L("المقاسات والغسيل وطريقة الطلب.", "Sizes, washing and ordering."),
      question: L("كيف أغسل الكتان؟", "How do I wash linen?"),
      answer: L(
        "اغسله على درجة ٤٠ بمنظف خفيف ودون مبيّض، وجفّفه في الهواء. ويصبح أنعم مع كل غسلة.",
        "Wash it at 40 degrees with a mild detergent and no bleach, and dry it in the air. It gets softer with every wash.",
      ),
      items: [
        { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
        { question: L("أين أجد مقاس الطقم؟", "Where do I find a set's size?"), answer: L("مقاسات كل طقم مذكورة في صفحته بالسنتيمتر.", "Each set's measurements are on its page in centimetres.") },
        { question: L("كيف أغسل القطع؟", "How do I wash the pieces?"), answer: L("طريقة غسل كل قطعة مذكورة في صفحتها.", "Each piece's washing care is on its page.") },
        { question: L("كم تكلفة الشحن ومدته؟", "What are the shipping cost and time?"), answer: L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout.") },
        { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("راجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "See the exchange and return policy page.") },
      ],
    },
    // Kit (F-139e): two more hero slides (photos derived: the story photo, then the banner photo).
    slides: [
      {
        alt: L("ورشة فيها لفائف قماش قطن وكتان وماكينة خياطة وعينات مطوية", "A workshop with bolts of cotton and linen, a sewing machine and folded samples"),
        eyebrow: L("الخامات", "The fabrics"),
        title: L("قطن وكتان مختار", "Chosen cotton and linen"),
        line: L("خامة كل قطعة مذكورة في صفحتها.", "Each piece's fabric is on its page."),
        cta: L("تسوّق الملاءات", "Shop sheets"),
      },
      {
        alt: L("خزانة مفتوحة فيها ملاءات مطوية بالأبيض والأزرق والرملي والأخضر", "An open cupboard of folded sheets in white, blue, sand and sage"),
        eyebrow: L("الألوان", "The colours"),
        title: L("ملاءات بألوان هادئة", "Sheets in quiet colours"),
        line: L("أبيض وأزرق فاتح ورملي وأخضر فاتح.", "White, dusty blue, sand and sage."),
        cta: L("كل المفروشات", "All textiles"),
      },
    ],
    // Kit: the wide banner (`photos.banner`).
    banner: {
      alt: L("خزانة طويلة برفوف مفتوحة عليها ملاءات مطوية بألوان هادئة", "A long cupboard with open shelves of folded sheets in quiet colours"),
      eyebrow: L("المفروشات", "Home textiles"),
      title: L("ملاءات وألحفة ومناشف", "Sheets, duvets and towels"),
      line: L("قطن وكتان بمقاسات واضحة لكل قطعة.", "Cotton and linen with clear sizes for every piece."),
      cta: L("تسوّق الآن", "Shop now"),
    },
    // Kit: four points, one per category (photos derived: the tiles, in order).
    features: {
      eyebrow: L("ما نقدّمه", "What we carry"),
      title: L("مفروشات لكل غرفة", "Textiles for every room"),
      line: L("للسرير والحمام والنوافذ.", "For the bed, the bathroom and the windows."),
      items: [
        { title: L("ملاءات وأطقم", "Sheets and sets"), line: L("قطن وكتان وبيركال.", "Cotton, linen and percale."), alt: L("سرير مفروش بملاءات كتان رملية من الجانب", "A bed made with sand linen, seen from the side") },
        { title: L("ألحفة وبطاطين", "Duvets and blankets"), line: L("ألحفة مبطّنة وبطاطين تريكو وفليس.", "Quilted duvets and knit and fleece throws."), alt: L("بطانية تريكو خضراء فاتحة على طرف سرير", "A sage knit throw over the end of a bed") },
        { title: L("وسائد ومناشف", "Pillows and towels"), line: L("وسائد وأغطية ومناشف قطن.", "Pillows, covers and cotton towels."), alt: L("مناشف بيضاء مطوية على سلم خشبي بجوار حوض", "White towels folded on a wooden ladder by a basin") },
        { title: L("ستائر وسجاد", "Curtains and rugs"), line: L("ستائر شيفون ومعتمة وسجاد جوت.", "Sheer and blackout curtains and jute rugs."), alt: L("ستائر شفافة في ضوء الشمس فوق سجادة جوت", "Sheer curtains in sunlight over a jute rug") },
      ],
    },
    // Kit: the photo wall (photos derived: the tiles, then the story photo).
    lookbook: { handle: L(HANDLE, HANDLE), line: L("صور من تشكيلتنا", "Photos from our range") },
    // Kit: the heading over the promises.
    promises: { title: L("قبل أن تطلب", "Before you order"), line: L("المقاس والخامة واضحان لكل قطعة.", "Clear size and fabric for every piece.") },
    // The store's short name (on `mafrash`, inside "About …").
    storeShort: L("نسمة", "Nisma"),
    // The link to the whole catalog (on `mafrash`, in the categories section).
    labels: { shopAll: L("كل المفروشات", "All textiles") },
  },
  productPage: { copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("يكمل السرير", "Completes the bed") } },
};
