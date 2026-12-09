/**
 * The tableware pack (niche editions, ROADMAP F-90): "Lamma", a tableware
 * shop of dinnerware, glassware and mugs, tea and coffee sets, and cutlery
 * and serving pieces for family gatherings. Data only; `sufra` draws it.
 *
 * Photos: generated from `docs/systems/editions-photos.md` (received
 * 2026-11-15, checked by eye: no people, hands, labels or logos), in the
 * public `library-media` bucket, `editions/tableware/`: twelve
 * white-background packshots named by slug and eight scenes as
 * `scene-<slot>`.
 *
 * Look: `sufra`, the niche's template (one template per niche). Its home
 * shows a full-bleed hero, the category tiles, the featured products, the
 * open-box and budget blocks and the delivery questions; no category rows,
 * so three products per category are enough.
 */
import { L } from "../../../../designs/_kit";
import { demoStore, handle, phone } from "../../../library-template";
import { editionPhoto } from "../../media";
import type { Edition } from "../../types";

const NICHE = "tableware";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);
const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

/** Category tiles, 3:4, in the categories' order. */
const TILES = [scene("tile-1"), scene("tile-2"), scene("tile-3"), scene("tile-4")];

/** Demo contact details (kit, F-139e): a seller replaces them. */
const PHONE_AR = phone("٠١٠٠ ٠٠٠ ٠٠٠٠");
const PHONE_EN = "+20 100 000 0000";
const EMAIL = "hello@lamma.example";
const HANDLE = handle("@lamma");

export const TABLEWARE: Edition = {
  niche: NICHE,
  looks: ["sufra"],
  priceBand: { min: 150, max: 4000 },
  // Square packshots on pure white: a square white stage shows each set whole.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  demo: demoStore({
    name: L("لمّة", "Lamma"),
    description: L("أطباق وأكواب وأطقم شاي وأدوات تقديم.", "Plates, glasses, tea sets and serveware."),
    categories: [
      ["dinnerware", "أطباق", "Dinnerware", TILES[0]!],
      ["glassware", "أكواب ومجات", "Glassware & mugs", TILES[1]!],
      ["tea-coffee", "أطقم شاي وقهوة", "Tea & coffee sets", TILES[2]!],
      ["cutlery", "ملاعق وأدوات تقديم", "Cutlery & serving", TILES[3]!],
    ],
    products: [
      ["gold-rim-dinner-set", "dinnerware", "طقم أطباق بحافة ذهبية", "Gold Rim Dinner Set", P("gold-rim-dinner-set"), 2450, { isFeatured: true, rating: 4.8, sold90: 132 }],
      ["egyptian-tea-glasses-set", "tea-coffee", "طقم ٦ أكواب شاي بأطباق", "Tea Glasses with Saucers, Set of 6", P("egyptian-tea-glasses-set"), 390, { isFeatured: true, rating: 4.9, sold90: 268 }],
      ["gold-cutlery-set", "cutlery", "طقم ملاعق ذهبي لفرد واحد", "Gold Cutlery Set for One", P("gold-cutlery-set"), 320, { isFeatured: true, rating: 4.6, sold90: 154 }],
      ["gold-rim-juice-glasses", "glassware", "٤ أكواب عصير بحافة ذهبية", "Gold Rim Juice Glasses, Set of 4", P("gold-rim-juice-glasses"), 450, { isFeatured: true, rating: 4.7, sold90: 176 }],
      ["white-porcelain-dinner-set", "dinnerware", "طقم أطباق بورسلين أبيض", "White Porcelain Dinner Set", P("white-porcelain-dinner-set"), 1650, { rating: 4.7, sold90: 141 }],
      ["porcelain-tea-set", "tea-coffee", "طقم شاي بورسلين بإبريق", "Porcelain Tea Set with Teapot", P("porcelain-tea-set"), 1350, { rating: 4.8, sold90: 98 }],
      ["wooden-serving-board", "cutlery", "لوح تقديم من خشب الأكاسيا", "Acacia Serving Board", P("wooden-serving-board"), 380, { rating: 4.7, sold90: 121 }],
      ["clear-water-glasses", "glassware", "٦ أكواب ماء شفافة", "Clear Water Glasses, Set of 6", P("clear-water-glasses"), 290, { rating: 4.6, sold90: 213 }],
      ["cobalt-pattern-plates", "dinnerware", "طبقان بنقشة كوبالت", "Cobalt Pattern Plates, Pair", P("cobalt-pattern-plates"), 520, { rating: 4.6, sold90: 87 }],
      ["turkish-coffee-cups-set", "tea-coffee", "طقم ٦ فناجين قهوة بنقشة ذهبية", "Turkish Coffee Cups, Set of 6", P("turkish-coffee-cups-set"), 690, { rating: 4.8, sold90: 164 }],
      ["steel-cutlery-set", "cutlery", "طقم ملاعق ستانلس لفرد واحد", "Brushed Steel Cutlery Set for One", P("steel-cutlery-set"), 220, { rating: 4.5, sold90: 139 }],
      ["ceramic-mug-pair", "glassware", "مجّان من السيراميك", "Ceramic Mug Pair", P("ceramic-mug-pair"), 340, { compareAtPrice: 390, rating: 4.6, sold90: 118 }],
    ],
  }),
  photos: {
    // `sufra`'s full-bleed hero.
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    tiles: TILES,
    // Drawn by no look today.
    banner: scene("banner"),
    // `sufra`'s about page.
    story: scene("story"),
  },
  copy: {
    announcement: [
      L("أطباق وأكواب وأطقم شاي", "Plates, glasses and tea sets"),
      L("صور ومقاسات لكل قطعة", "Photos and sizes for every piece"),
      L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    ],
    nav: [
      { label: L("الأطباق", "Dinnerware"), href: search("أطباق") },
      { label: L("أطقم الشاي", "Tea sets"), href: search("شاي") },
    ],
    hero: {
      alt: L("مائدة مجهّزة بأطباق بحافة ذهبية وأكواب شاي في ضوء الغروب", "A table laid with gold-rim plates and tea glasses in sunset light"),
      eyebrow: L("أدوات المائدة", "Tableware"),
      title: L("أدوات مائدة لكل مناسبة", "Tableware for every occasion"),
      line: L("أطباق وأكواب وأطقم شاي بألوان تتناسق معًا.", "Plates, glasses and tea sets in colours that go together."),
      cta: L("تسوّق الأطباق", "Shop dinnerware"),
      // Kit (F-139e): three short tags, a second button and a small note.
      badges: [L("أطباق", "Plates"), L("أكواب", "Glasses"), L("أطقم شاي", "Tea sets")],
      cta2: L("تواصل معنا", "Contact us"),
      note: L("خامة كل قطعة ومقاسها في صفحتها.", "Each piece's material and size on its page."),
    },
    categories: { title: L("جهّز مائدتك", "Set your table"),
      eyebrow: L("الأقسام", "Categories"),
      line: L("أطباق وأكواب وأطقم شاي وأدوات تقديم.", "Plates, glasses, tea sets and serveware."),
    },
    products: { primary: { eyebrow: L("اختيارنا", "Our pick"), title: L("طقم المائدة", "The table set"), line: L("قطع تجهّز مائدة كاملة.", "The pieces that set a whole table.") } },
    story: {
      alt: L("ورشة بورسلين فيها أطباق بيضاء على رفوف وألوان كوبالت", "A porcelain workshop with white plates on racks and cobalt paints"),
      eyebrow: L("حكايتنا", "Our story"),
      title: L("خامات ومقاسات واضحة", "Clear materials and sizes"),
      text: L("نذكر خامة كل قطعة ومقاسها وطريقة غسلها في صفحتها.", "Each piece's page lists its material, size and washing care."),
      cta: L("كل المنتجات", "Shop all"),
    },
    trust: [
      { title: L("صور ومقاسات", "Photos and sizes"), line: L("لكل قطعة", "For every piece") },
      { title: L("تشكيلة متنوعة", "A full range"), line: L("أطباق وأكواب وأطقم شاي", "Plates, glasses and tea sets") },
      { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
    newsletter: {
      title: L("قطع جديدة قبل كل موسم", "New pieces before every season"),
      line: L("رسالة واحدة قبل رمضان والأعياد بالأطقم الجديدة.", "One letter before Ramadan and the holidays with the new sets."),
      eyebrow: L("نشرة لمّة", "The Lamma letter"),
      note: L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
      interests: [L("الأطباق", "Dinnerware"), L("الأكواب", "Glassware"), L("أطقم الشاي", "Tea sets"), L("أدوات التقديم", "Serveware")],
    },
    about: {
      line: L("أطباق وأكواب وأطقم شاي وأدوات تقديم.", "Plates, glasses, tea sets and serveware."),
      alt: L("ورشة بورسلين فيها أطباق بيضاء على رفوف وألوان كوبالت", "A porcelain workshop with white plates on racks and cobalt paints"),
      eyebrow: L("حكايتنا", "Our story"),
      title: L("أدوات مائدة تتناسق معًا", "Tableware that goes together"),
      text: L(
        "نختار الأطباق والأكواب وأطقم الشاي بألوان تتناسق معًا، ونذكر خامة كل قطعة وطريقة العناية بها.",
        "We choose plates, glasses and tea sets in colours that go together, and list each piece's material and care.",
      ),
      more: L("ولأي سؤال عن القطع، تواصل معنا.", "For any question about our pieces, contact us."),
      cta: L("كل المنتجات", "Shop all"),
    },
    contact: {
      title: L("تواصل معنا", "Contact us"),
      line: L("اسألنا عن طقم لعدد معيّن أو عن قطعة.", "Ask us about a set for a number of people or a single piece."),
      heading: L("اسأل عن طلبك أو عن قطعة", "Ask about your order or a piece"),
      // Demo values (kit): a seller replaces them.
      phone: L(PHONE_AR, PHONE_EN),
      email: L(handle(EMAIL), EMAIL),
      address: L("مصر الجديدة، القاهرة", "Heliopolis, Cairo"),
      hours: L("السبت إلى الخميس، ١٠ ص – ٨ م", "Saturday to Thursday, 10am to 8pm"),
    },
    faq: {
      line: L("الخامات والمقاسات وطريقة الطلب.", "Materials, sizes and ordering."),
      question: L("هل تصلح الأطباق لغسالة الأطباق؟", "Are the plates dishwasher-safe?"),
      answer: L("طريقة غسل كل قطعة مذكورة في صفحتها.", "Each piece's washing care is on its page."),
      items: [
        { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف القطع إلى السلة، ثم أكمل بيانات الطلب.", "Add pieces to your cart, then complete your order details.") },
        { question: L("كم قطعة في الطقم؟", "How many pieces are in a set?"), answer: L("عدد قطع كل طقم مذكور في صفحته.", "Each set's piece count is on its page.") },
        { question: L("هل تصلح القطع لغسالة الأطباق؟", "Are the pieces dishwasher-safe?"), answer: L("طريقة غسل كل قطعة مذكورة في صفحتها.", "Each piece's washing care is on its page.") },
        { question: L("كم تكلفة الشحن ومدته؟", "What are the shipping cost and time?"), answer: L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout.") },
        { question: L("هل يمكنني إرجاع قطعة؟", "Can I return a piece?"), answer: L("راجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "See the exchange and return policy page.") },
      ],
    },
    // Kit (F-139e): two more hero slides (photos derived: the story photo, then the banner photo).
    slides: [
      {
        alt: L("ورشة بورسلين فيها أطباق بيضاء على رفوف وألوان كوبالت", "A porcelain workshop with white plates on racks and cobalt paints"),
        eyebrow: L("الخامات", "Materials"),
        title: L("بورسلين وزجاج وخزف", "Porcelain, glass and stoneware"),
        line: L("خامة كل قطعة وطريقة غسلها في صفحتها.", "Each piece's material and care on its page."),
        cta: L("تسوّق الأطباق", "Shop dinnerware"),
      },
      {
        alt: L("مائدة طويلة عليها أطباق وتمر وأكواب شاي", "A long table set with dishes, dates and tea glasses"),
        eyebrow: L("المائدة", "The table"),
        title: L("مائدة كاملة من مكان واحد", "A whole table in one place"),
        line: L("أطباق وأكواب وأطقم شاي تتناسق معًا.", "Plates, glasses and tea sets that go together."),
        cta: L("كل المنتجات", "All products"),
      },
    ],
    // Kit: the wide banner (`photos.banner`).
    banner: {
      alt: L("مائدة إفطار طويلة عليها أطباق وتمر وأكواب شاي", "A long iftar table with dishes, dates and tea glasses"),
      eyebrow: L("أدوات المائدة", "Tableware"),
      title: L("أطباق وأكواب وأطقم شاي", "Plates, glasses and tea sets"),
      line: L("قطع بألوان تتناسق معًا.", "Pieces in colours that go together."),
      cta: L("تسوّق الآن", "Shop now"),
    },
    // Kit: four points, one per category (photos derived: the tiles, in order).
    features: {
      eyebrow: L("ما نقدّمه", "What we carry"),
      title: L("كل ما تحتاجه المائدة", "Everything for the table"),
      line: L("للأكل والشرب والتقديم.", "For eating, drinking and serving."),
      items: [
        { title: L("أطباق", "Dinnerware"), line: L("أطقم أطباق وأطباق منقوشة.", "Dinner sets and patterned plates."), alt: L("مكان طعام مجهّز على مفرش كتان بيج من أعلى", "A place setting on a beige linen cloth, from above") },
        { title: L("أكواب ومجات", "Glasses and mugs"), line: L("أكواب ماء وعصير ومجات.", "Water glasses, juice glasses and mugs."), alt: L("أكواب وإبريق ماء على حافة نافذة مشمسة", "Glasses and a water jug on a sunny windowsill") },
        { title: L("أطقم شاي وقهوة", "Tea and coffee sets"), line: L("أكواب شاي وفناجين قهوة وأطقم بإبريق.", "Tea glasses, coffee cups and teapot sets."), alt: L("أكواب شاي على صينية نحاسية في شرفة", "Tea glasses on a brass tray on a balcony") },
        { title: L("ملاعق وأدوات تقديم", "Cutlery and serving"), line: L("ملاعق وشوك وألواح تقديم.", "Cutlery and serving boards."), alt: L("ملاعق ولوح تقديم على طاولة بيضاء بجوار منديل", "Cutlery and a serving board on a white table by a napkin") },
      ],
    },
    // Kit: the photo wall (photos derived: the tiles, then the story photo).
    lookbook: { handle: L(HANDLE, HANDLE), line: L("صور من تشكيلتنا", "Photos from our range") },
    // Kit: the heading over the promises.
    promises: { title: L("قبل أن تطلب", "Before you order"), line: L("صور ومقاسات واضحة لكل قطعة.", "Clear photos and sizes for every piece.") },
  },
  productPage: { copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("يكمل المائدة", "Completes the table") } },
};
