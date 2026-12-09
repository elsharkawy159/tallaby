/**
 * The meat and poultry pack (niche editions, ROADMAP F-90): "El Kassab", a
 * butcher's of beef and veal, lamb, poultry and ready-to-cook kofta,
 * sausages and shish tawook, cut to order and delivered chilled. Data only;
 * `lahma` draws it.
 *
 * Photos: generated from `docs/systems/editions-photos.md` (received
 * 2026-11-15, checked by eye: no people, hands, labels or logos), in the
 * public `library-media` bucket, `editions/meat-poultry/`: twelve
 * white-background packshots named by slug and eight scenes as
 * `scene-<slot>`.
 *
 * Look: `lahma`, the niche's template (one template per niche). Its poster
 * hero carries a small note and a round price sticker (`custom.hero-*`, a
 * price point, not an offer); the home shows the category circles, a bento
 * block and the cold-chain delivery zones (`custom.zone*`); no category
 * rows, so three products per category are enough. No `reviews`: a pack
 * holds no invented buyer quotes, and without them `lahma` leaves its wall
 * out.
 */
import { L } from "../../../../designs/_kit";
import { demoStore, handle, phone } from "../../../library-template";
import { editionPhoto } from "../../media";
import type { Edition } from "../../types";

const NICHE = "meat-poultry";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);
const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

/** Category tiles, 3:4, in the categories' order. */
const TILES = [scene("tile-1"), scene("tile-2"), scene("tile-3"), scene("tile-4")];

/** Demo contact details (kit, F-139e): a seller replaces them. */
const PHONE_AR = phone("٠١٠٠ ٠٠٠ ٠٠٠٠");
const PHONE_EN = "+20 100 000 0000";
const EMAIL = "hello@kassab.example";
const HANDLE = handle("@kassab");

export const MEAT_POULTRY: Edition = {
  niche: NICHE,
  looks: ["lahma"],
  priceBand: { min: 80, max: 2500 },
  // Square packshots on pure white: a square white stage shows each tray whole.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  demo: demoStore({
    name: L("القصّاب", "El Kassab"),
    description: L("لحوم بلدي ودواجن وقطعيات جاهزة للطبخ.", "Local meat, poultry and ready-to-cook cuts."),
    categories: [
      ["beef", "لحم بقري", "Beef & veal", TILES[0]!],
      ["lamb", "لحم ضأن", "Lamb", TILES[1]!],
      ["poultry", "دواجن", "Poultry", TILES[2]!],
      ["ready", "جاهز للطبخ", "Ready to cook", TILES[3]!],
    ],
    products: [
      ["beef-ribeye-steaks", "beef", "ستيك ريب آي (٢ قطعة)", "Ribeye Steaks, 2 Pieces", P("beef-ribeye-steaks"), 650, { isFeatured: true, rating: 4.9, sold90: 142 }],
      ["lamb-chops", "lamb", "ريش ضأن (١ كيلو)", "Lamb Chops, 1 kg", P("lamb-chops"), 980, { isFeatured: true, rating: 4.8, sold90: 118 }],
      ["whole-chicken", "poultry", "دجاجة كاملة", "Whole Chicken", P("whole-chicken"), 210, { rating: 4.7, sold90: 356 }],
      ["raw-kofta-skewers", "ready", "كفتة على أسياخ (١ كيلو)", "Kofta Skewers, 1 kg", P("raw-kofta-skewers"), 480, { isFeatured: true, rating: 4.8, sold90: 233 }],
      ["beef-cubes", "beef", "لحم مكعبات (١ كيلو)", "Beef Cubes, 1 kg", P("beef-cubes"), 460, { rating: 4.7, sold90: 287 }],
      ["lamb-leg", "lamb", "فخذ ضأن", "Leg of Lamb", P("lamb-leg"), 1650, { rating: 4.8, sold90: 64 }],
      ["chicken-breast-fillets", "poultry", "صدور دجاج فيليه (١ كيلو)", "Chicken Breast Fillets, 1 kg", P("chicken-breast-fillets"), 260, { rating: 4.7, sold90: 312 }],
      ["sogo-sausages", "ready", "سجق بلدي (١ كيلو)", "Egyptian Sausage, 1 kg", P("sogo-sausages"), 420, { rating: 4.6, sold90: 176 }],
      ["minced-beef", "beef", "لحم مفروم (١ كيلو)", "Minced Beef, 1 kg", P("minced-beef"), 440, { rating: 4.7, sold90: 341 }],
      ["lamb-shoulder-cubes", "lamb", "كتف ضأن بالعظم (١ كيلو)", "Lamb Shoulder on the Bone, 1 kg", P("lamb-shoulder-cubes"), 820, { rating: 4.6, sold90: 89 }],
      ["chicken-thighs", "poultry", "أوراك دجاج (١ كيلو)", "Chicken Thighs, 1 kg", P("chicken-thighs"), 190, { rating: 4.6, sold90: 254 }],
      ["marinated-shish-tawook", "ready", "شيش طاووق متبّل (١ كيلو)", "Marinated Shish Tawook, 1 kg", P("marinated-shish-tawook"), 340, { compareAtPrice: 380, rating: 4.7, sold90: 198 }],
    ],
  }),
  photos: {
    // `lahma`'s poster hero.
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    tiles: TILES,
    // Drawn by no look today.
    banner: scene("banner"),
    // `lahma`'s about page.
    story: scene("story"),
  },
  copy: {
    announcement: [
      L("لحوم ودواجن وقطعيات جاهزة", "Meat, poultry and ready-to-cook cuts"),
      L("الوزن والسعر واضحان لكل قطعية", "Clear weight and price for every cut"),
      L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    ],
    labels: { search: L("ابحث عن ريش، كفتة، دجاج…", "Search chops, kofta, chicken…") },
    // Only `nav.0.href` is read by `lahma`: where the hero's and the about page's buttons go.
    nav: [{ label: L("الجاهز للطبخ", "Ready to cook"), href: search("كيلو") }],
    hero: {
      alt: L("قطعتا ستيك ريب آي على لوح حجري بجوار إكليل الجبل والثوم", "Two ribeye steaks on a slate board with rosemary and garlic"),
      eyebrow: L("لحوم بلدي", "Local meat"),
      title: L("لحوم ودواجن وقطعيات مختارة", "Meat, poultry and chosen cuts"),
      line: L("لحم بقري وضأن ودواجن وقطعيات جاهزة للطبخ.", "Beef, lamb, poultry and ready-to-cook cuts."),
      cta: L("تسوّق اللحوم", "Shop meat"),
      // Kit (F-139e): a second button (on `atara`, to `nav.1`: the beef).
      cta2: L("تسوّق اللحم البقري", "Shop beef"),
      // `lahma`: the hero's small line and its round sticker (a price point, not an offer).
      note: L("لحوم بلدي", "Local meat"),
      badges: [L("من", "From"), L("١٩٠", "190"), L("ج.م", "EGP")],
    },
    categories: { title: L("ماذا ستطبخ اليوم؟", "What are you cooking today?"),
      eyebrow: L("الأقسام", "Categories"),
      line: L("لحم بقري وضأن ودواجن وقطعيات جاهزة للطبخ.", "Beef, lamb, poultry and ready-to-cook cuts."),
    },
    products: { primary: { eyebrow: L("الأكثر طلبًا", "Most ordered"), title: L("اختيارات الأسبوع", "This week"), line: L("القطعيات الأكثر طلبًا.", "Our most-ordered cuts.") } },
    story: {
      alt: L("ملحمة نظيفة فيها قرمة خشبية وسكاكين على الجدار", "A clean butcher's shop with a wooden block and knives on the wall"),
      eyebrow: L("من الملحمة", "From the shop"),
      title: L("قطعيات مختارة", "Chosen cuts"),
      text: L("نذكر وزن كل قطعية وطريقة تقطيعها في صفحتها.", "Each cut's weight and how it is cut are on its page."),
      cta: L("تسوّق اللحوم", "Shop meat"),
    },
    trust: [
      { title: L("الوزن واضح", "Clear weights"), line: L("لكل قطعية وزنها وسعرها", "Weight and price for every cut") },
      { title: L("تشكيلة متنوعة", "A full range"), line: L("لحم بقري وضأن ودواجن", "Beef, lamb and poultry") },
      { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
    newsletter: {
      title: L("وصفات الأسبوع", "This week's recipes"),
      line: L("رسالة أسبوعية فيها وصفة والقطعية المناسبة لها.", "A weekly letter with a recipe and the right cut for it."),
      eyebrow: L("نشرة القصّاب", "The El Kassab letter"),
      note: L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
      interests: [L("اللحم البقري", "Beef"), L("الضأن", "Lamb"), L("الدواجن", "Poultry"), L("الجاهز للطبخ", "Ready to cook")],
    },
    footer: { line: L("لحوم ودواجن وقطعيات مختارة", "Meat, poultry and chosen cuts") },
    about: {
      line: L("ملحمة للحوم البلدي والدواجن.", "A butcher's for local meat and poultry."),
      alt: L("ملحمة نظيفة فيها قرمة خشبية وسكاكين على الجدار", "A clean butcher's shop with a wooden block and knives on the wall"),
      eyebrow: L("حكايتنا", "Our story"),
      title: L("لحوم بلدي وقطعيات مختارة", "Local meat and chosen cuts"),
      text: L(
        "نقدّم لحمًا بقريًا وضأنًا ودواجن وقطعيات جاهزة للطبخ، ونذكر وزن كل قطعية وسعرها في صفحتها.",
        "We offer beef, lamb, poultry and ready-to-cook cuts, with each cut's weight and price on its page.",
      ),
      more: L("ولأي سؤال عن القطعيات، تواصل معنا.", "For any question about our cuts, contact us."),
      cta: L("تسوّق اللحوم", "Shop meat"),
    },
    contact: {
      title: L("تواصل معنا", "Contact us"),
      line: L("اسأل عن أي قطعية أو كمية.", "Ask about any cut or quantity."),
      heading: L("اسأل عن قطعية", "Ask about a cut"),
      // Demo values (kit): a seller replaces them.
      phone: L(PHONE_AR, PHONE_EN),
      email: L(handle(EMAIL), EMAIL),
      address: L("السيدة زينب، القاهرة", "Sayeda Zeinab, Cairo"),
      hours: L("كل يوم، ٩ ص – ١٠ م", "Every day, 9am to 10pm"),
    },
    faq: {
      line: L("القطعيات والأوزان وطريقة الطلب.", "Cuts, weights and ordering."),
      question: L("كيف أعرف وزن القطعية؟", "How do I know a cut's weight?"),
      answer: L("وزن كل قطعية مذكور في صفحتها، وقد يختلف قليلًا من قطعة لأخرى.", "Each cut's weight is on its page, and it may vary slightly from piece to piece."),
      items: [
        { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف القطعيات إلى السلة، ثم أكمل بيانات الطلب.", "Add cuts to your cart, then complete your order details.") },
        { question: L("كيف أعرف وزن القطعية؟", "How do I know a cut's weight?"), answer: L("وزن كل قطعية في صفحتها، وقد يختلف قليلًا.", "Each cut's weight is on its page and may vary slightly.") },
        { question: L("كيف أحفظ اللحوم بعد الاستلام؟", "How do I store meat after delivery?"), answer: L("ضعها في الثلاجة أو الفريزر فور الاستلام.", "Put it in the fridge or freezer as soon as it arrives.") },
        { question: L("كم تكلفة الشحن ومدته؟", "What are the shipping cost and time?"), answer: L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout.") },
        { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("راجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "See the exchange and return policy page.") },
      ],
    },
    // Kit (F-139e): two more hero slides (photos derived: the story photo, then the banner photo).
    slides: [
      {
        alt: L("ملحمة نظيفة بجدران بيضاء فيها قرمة خشبية وسكاكين على حامل", "A clean white-tiled butcher's room with a wooden block and knives on a rail"),
        eyebrow: L("من الملحمة", "From the shop"),
        title: L("قطعيات مختارة", "Chosen cuts"),
        line: L("وزن كل قطعية وطريقة تقطيعها في صفحتها.", "Each cut's weight and how it is cut on its page."),
        cta: L("تسوّق اللحوم", "Shop meat"),
      },
      {
        alt: L("فاترينة ملحمة طويلة فيها قطعيات على صوانٍ بيضاء", "A long butcher's counter with cuts on white trays"),
        eyebrow: L("الجاهز للطبخ", "Ready to cook"),
        title: L("كفتة وشيش طاووق وسجق", "Kofta, shish tawook and sausage"),
        line: L("قطعيات جاهزة للشوي والطبخ.", "Cuts ready to grill and cook."),
        cta: L("كل المنتجات", "All products"),
      },
    ],
    // Kit: the wide banner (`photos.banner`).
    banner: {
      alt: L("فاترينة ملحمة طويلة نظيفة فيها قطعيات مرتبة على صوانٍ بيضاء", "A long clean butcher's counter with cuts laid neatly on white trays"),
      eyebrow: L("لحوم ودواجن", "Meat and poultry"),
      title: L("لحم بقري وضأن ودواجن", "Beef, lamb and poultry"),
      line: L("الوزن والسعر واضحان لكل قطعية.", "Clear weight and price for every cut."),
      cta: L("تسوّق الآن", "Shop now"),
    },
    // Kit: four points, one per category (photos derived: the tiles, in order); on `loaf`, a checklist of their titles.
    features: {
      eyebrow: L("ما نقدّمه", "What we carry"),
      title: L("لحوم ودواجن وقطعيات جاهزة", "Meat, poultry and ready cuts"),
      line: L("وزن كل قطعية وسعرها في صفحتها.", "Each cut's weight and price on its page."),
      items: [
        { title: L("لحم بقري", "Beef and veal"), line: L("ستيك ومكعبات ولحم مفروم.", "Steaks, cubes and minced beef."), alt: L("قطعيات لحم بقري على ورق جزارة مع حبات فلفل", "Beef cuts on butcher paper with peppercorns") },
        { title: L("لحم ضأن", "Lamb"), line: L("ريش وفخذ وكتف.", "Chops, leg and shoulder."), alt: L("ريش ضأن على لوح حجري داكن مع أعشاب", "Lamb chops on a dark stone board with herbs") },
        { title: L("دواجن", "Poultry"), line: L("دجاج كامل وصدور وأوراك.", "Whole chickens, breasts and thighs."), alt: L("دجاجة كاملة في طبق خزفي أبيض مع ليمون وزعتر", "A whole chicken in a white dish with lemons and thyme") },
        { title: L("جاهز للطبخ", "Ready to cook"), line: L("كفتة وشيش طاووق وسجق.", "Kofta, shish tawook and sausage."), alt: L("أسياخ كفتة وشيش طاووق على صينية شواء", "Kofta and shish tawook skewers on a grill tray") },
      ],
    },
    // Kit: the photo wall (photos derived: the tiles, then the story photo).
    lookbook: { handle: L(HANDLE, HANDLE), line: L("صور من الملحمة", "Photos from our shop") },
    // Kit: the heading over the promises.
    promises: { title: L("قبل أن تطلب", "Before you order"), line: L("الوزن والسعر واضحان لكل قطعية.", "Clear weight and price for every cut.") },
    custom: {
      // `lahma`: the footer's sign-off button.
      "footer-cta": L("تواصل معنا", "Contact us"),
      // `lahma`: the chilled delivery zones.
      "zones-eyebrow": L("توصيل مبرد", "Chilled delivery"),
      "zones-title": L("يصل مبردًا", "It arrives chilled"),
      "zones-line": L("حقائب مبردة من المتجر حتى عنوانك.", "Chilled bags from our shop to your address."),
      "zones-note": L("التكلفة والمدة حسب منطقتك", "Fee and time depend on your area"),
      "zone-1-name": L("وسط القاهرة", "Downtown Cairo"),
      "zone-1-time": L("نفس اليوم", "Same day"),
      "zone-1-price": L("٤٠ ج.م", "EGP 40"),
      "zone-2-name": L("الجيزة والدقي", "Giza & Dokki"),
      "zone-3-name": L("مدينة نصر ومصر الجديدة", "Nasr City & Heliopolis"),
      "zone-3-time": L("نفس اليوم", "Same day"),
      "zone-3-price": L("٤٠ ج.م", "EGP 40"),
      "zone-4-name": L("٦ أكتوبر والشيخ زايد", "6th of October & Sheikh Zayed"),
      "zone-4-time": L("نفس اليوم", "Same day"),
      "zone-4-price": L("٥٥ ج.م", "EGP 55"),
      "zone-5-name": L("العاصمة الجديدة", "New Capital"),
      "zone-5-time": L("اليوم التالي", "Next day"),
      "zone-5-price": L("٧٠ ج.م", "EGP 70"),
    },
  },
  productPage: { copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("يكمل الوجبة", "Completes the meal") } },
};
