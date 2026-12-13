/**
 * The bakery pack (niche editions, ROADMAP F-90): "Forn", a neighbourhood
 * bakery of breads, pastries, savoury pies, and biscuits and rusks, baked
 * every morning. Data only; `loaf` draws it.
 *
 * Photos: generated from `docs/systems/editions-photos.md` (received
 * 2026-11-15, checked by eye: no people, hands, labels or logos), in the
 * public `library-media` bucket, `editions/bakery/`: twelve
 * white-background packshots named by slug and eight scenes as
 * `scene-<slot>`.
 *
 * Look: `loaf`, the niche's template (one template per niche), a Liquid
 * theme on the kit since 2026-12-13 (plan task 10): the full hero takes
 * `hero` and both hero photos, the category tiles `photos.tiles`, the main
 * grid `products.primary` (the four most ordered), the story `story`, the
 * how-to-order steps `photos.banner` and `banner.alt`, the 4th category's
 * row (three products), and the newsletter, footer, about, contact and FAQ
 * pages their slots. No `reviews`: a pack holds no invented buyer quotes.
 * Its about page falls back to the story photo (no `about`). The rest of the
 * copy (features, trust, slides, labels, custom) is kit content other looks
 * may draw.
 */
import { L } from "../../../../designs/_kit";
import { demoStore, handle, phone } from "../../../library-template";
import { editionPhoto } from "../../media";
import type { Edition } from "../../types";

const NICHE = "bakery";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Category tiles, 3:4, in the categories' order. */
const TILES = [scene("tile-1"), scene("tile-2"), scene("tile-3"), scene("tile-4")];

/** Demo contact details (kit, F-139e): a seller replaces them. */
const PHONE_AR = phone("٠١٠٠ ٠٠٠ ٠٠٠٠");
const PHONE_EN = "+20 100 000 0000";
const EMAIL = "hello@forn.example";
const HANDLE = handle("@forn");

export const BAKERY: Edition = {
  niche: NICHE,
  looks: ["loaf"],
  priceBand: { min: 15, max: 400 },
  // Square packshots on pure white: a square white stage shows each plate whole.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  demo: demoStore({
    name: L("فرن", "Forn"),
    description: L("خبز ومعجنات وفطائر وبسكويت.", "Bread, pastries, pies and biscuits."),
    categories: [
      ["breads", "الخبز", "Breads", TILES[0]!],
      ["pastries", "المعجنات", "Pastries", TILES[1]!],
      ["pies", "الفطائر والمحشوات", "Savoury pies", TILES[2]!],
      ["biscuits", "البسكويت والبقسماط", "Biscuits & rusks", TILES[3]!],
    ],
    // Newest first; `sold90` orders the best sellers (`loaf`'s main grid and its library grid).
    products: [
      ["sourdough-loaf", "breads", "رغيف بالخميرة الطبيعية", "Sourdough Loaf", P("sourdough-loaf"), 95, { isFeatured: true, rating: 4.9, sold90: 284 }],
      ["butter-croissants", "pastries", "٣ كرواسون بالزبدة", "Butter Croissants, 3 Pieces", P("butter-croissants"), 90, { isFeatured: true, rating: 4.8, sold90: 312 }],
      ["feteer-meshaltet", "pies", "فطير مشلتت", "Feteer Meshaltet", P("feteer-meshaltet"), 160, { isFeatured: true, rating: 4.9, sold90: 198 }],
      ["date-qurs", "biscuits", "٤ أقراص بالعجوة", "Date Qurs, 4 Pieces", P("date-qurs"), 60, { rating: 4.7, sold90: 176 }],
      ["aish-baladi-loaves", "breads", "٣ أرغفة خبز بلدي", "Baladi Bread, 3 Loaves", P("aish-baladi-loaves"), 20, { rating: 4.8, sold90: 421 }],
      ["pain-au-chocolat", "pastries", "٢ معجنات بالشوكولاتة", "Pain au Chocolat, 2 Pieces", P("pain-au-chocolat"), 80, { rating: 4.7, sold90: 233 }],
      ["meat-sambousek", "pies", "٦ سمبوسك باللحم", "Meat Sambousek, 6 Pieces", P("meat-sambousek"), 120, { rating: 4.7, sold90: 167 }],
      ["boksomat-rusks", "biscuits", "كيس بقسماط", "Boksomat Rusks Bag", P("boksomat-rusks"), 75, { rating: 4.6, sold90: 154 }],
      ["fino-bread-rolls", "breads", "٤ أرغفة خبز فينو", "Fino Rolls, 4 Pieces", P("fino-bread-rolls"), 30, { rating: 4.6, sold90: 302 }],
      ["cheese-pate", "pastries", "٣ باتيه بالجبن", "Cheese Pâté, 3 Pieces", P("cheese-pate"), 75, { rating: 4.6, sold90: 188 }],
      ["spinach-fatayer", "pies", "٤ فطائر بالسبانخ", "Spinach Fatayer, 4 Pieces", P("spinach-fatayer"), 85, { rating: 4.5, sold90: 121 }],
      ["sesame-ring-biscuits", "biscuits", "كعك بالسمسم", "Sesame Ring Biscuits", P("sesame-ring-biscuits"), 70, { compareAtPrice: 80, rating: 4.6, sold90: 139 }],
    ],
  }),
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    tiles: TILES,
    // `loaf`: the photo over the how-to-order steps.
    banner: scene("banner"),
    // `loaf`'s story on the home page, and its about page.
    story: scene("story"),
  },
  copy: {
    announcement: [
      L("خبز ومعجنات وفطائر", "Bread, pastries and pies"),
      L("صور ومكونات لكل منتج", "Photos and ingredients for every product"),
      L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    ],
    hero: {
      alt: L("أرغفة خبز بلدي منتفخة في سلة أمام الفرن", "Puffed baladi loaves in a basket by the oven"),
      eyebrow: L("من الفرن", "From the oven"),
      title: L("خبز", "Bread"),
      line: L("خبز وكرواسون وفطائر من فرننا.", "Bread, croissants and feteer from our oven."),
      cta: L("تسوّق المخبوزات", "Shop our bakes"),
      // Kit (F-139e): three short tags, a second button (on `atara`, to `nav.1`: the pastries) and a small note.
      badges: [L("خبز", "Bread"), L("معجنات", "Pastries"), L("فطائر", "Pies")],
      cta2: L("تسوّق المعجنات", "Shop pastries"),
      note: L("مكونات كل منتج في صفحته.", "Every product's ingredients are on its page."),
    },
    categories: { title: L("من الفرن", "From the oven"),
      eyebrow: L("الأقسام", "Categories"),
      line: L("خبز ومعجنات وفطائر وبسكويت.", "Bread, pastries, pies and biscuits."),
    },
    products: { primary: { title: L("مخبوزات مختارة", "Selected bakes"), line: L("أكثر ما يطلبه العملاء من الفرن.", "What customers order most from the oven.") } },
    story: {
      alt: L("فرن طوب مشتعل وعجين يرتاح على طاولة خشبية", "A lit brick oven and dough resting on a wooden table"),
      eyebrow: L("من الفرن", "From the oven"),
      title: L("مخبوزات بمكونات بسيطة", "Bakes with simple ingredients"),
      text: L("نعجن ونخبز الخبز والمعجنات والفطائر، ونذكر مكونات كل منتج في صفحته.", "We knead and bake our bread, pastries and pies, and list each product's ingredients on its page."),
      cta: L("اطلب الآن", "Order now"),
    },
    // Kit: what the shop offers, four points (photos derived: the tiles). Not a sequence, so `loaf` does not number them.
    features: {
      eyebrow: L("ما نقدّمه", "What we offer"),
      title: L("خبز ومعجنات وفطائر وبسكويت", "Bread, pastries, pies and biscuits"),
      line: L("مكونات كل منتج مذكورة في صفحته.", "Each product's ingredients are on its page."),
      items: [
        { title: L("خبز ومعجنات", "Bread and pastries"), line: L("أرغفة ومعجنات من فرننا.", "Loaves and pastries from our oven."), alt: L("الخبز", "Breads") },
        {
          title: L("مكونات مذكورة لكل منتج", "Ingredients listed for every product"),
          line: L("الدقيق والزبدة والحشوات في صفحة كل منتج.", "Flour, butter and fillings on each product's page."),
          alt: L("المعجنات", "Pastries"),
        },
        { title: L("فطائر وبسكويت", "Pies and biscuits"), line: L("فطائر محشوة وبسكويت وبقسماط.", "Filled pies, biscuits and rusks."), alt: L("الفطائر والمحشوات", "Savoury pies") },
        { title: L("تسوّق سهل من هاتفك", "Easy shopping from your phone"), line: L("اطلب بسهولة من هاتفك.", "Order easily from your phone."), alt: L("البسكويت والبقسماط", "Biscuits and rusks") },
      ],
    },
    trust: [
      { title: L("مكونات واضحة", "Clear ingredients"), line: L("في صفحة كل منتج", "On every product page") },
      { title: L("تشكيلة متنوعة", "A full range"), line: L("خبز ومعجنات وفطائر وبسكويت", "Bread, pastries, pies and biscuits") },
      { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
    newsletter: {
      title: L("أخبار الفرن", "Bakery news"),
      line: L("المخبوزات الجديدة وقائمة نهاية الأسبوع.", "New bakes and the weekend list."),
      eyebrow: L("نشرة فرن", "The Forn letter"),
      note: L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
      interests: [L("الخبز", "Bread"), L("المعجنات", "Pastries"), L("الفطائر", "Pies"), L("البسكويت", "Biscuits")],
    },
    about: {
      line: L("فرن صغير للخبز والمعجنات.", "A small bakery for bread and pastries."),
      alt: L("فرن طوب مشتعل وعجين يرتاح على طاولة خشبية", "A lit brick oven and dough resting on a wooden table"),
      eyebrow: L("حكايتنا", "Our story"),
      title: L("خبز ومعجنات من فرننا", "Bread and pastries from our oven"),
      text: L(
        "نعجن العجين ونتركه يرتاح قبل الخبز، ونقدّم الخبز والكرواسون والفطائر والبسكويت.",
        "We knead the dough and let it rest before baking, and offer bread, croissants, pies and biscuits.",
      ),
      more: L("ولأي سؤال عن المنتجات، تواصل معنا.", "For any question about our products, contact us."),
      cta: L("اطلب الآن", "Order now"),
    },
    contact: {
      title: L("تواصل معنا", "Contact us"),
      line: L("اسألنا عن أي منتج أو طلب.", "Ask us about any product or order."),
      heading: L("عن منتج أو طلب", "About a product or an order"),
      // Demo values (kit): a seller replaces them.
      phone: L(PHONE_AR, PHONE_EN),
      email: L(handle(EMAIL), EMAIL),
      address: L("شبرا، القاهرة", "Shubra, Cairo"),
      hours: L("كل يوم، ٨ ص – ١٠ م", "Every day, 8am to 10pm"),
    },
    faq: {
      line: L("الطلبات والمخبوزات والمكونات.", "Orders, bakes and ingredients."),
      question: L("متى يصل الطلب؟", "When does my order arrive?"),
      answer: L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout."),
      // The FAQ page's questions.
      items: [
        { question: L("متى يصل الطلب؟", "When does my order arrive?"), answer: L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout.") },
        { question: L("هل يمكنني طلب كمية كبيرة؟", "Can I order a large quantity?"), answer: L("نعم، تواصل معنا لمعرفة الكميات المتاحة.", "Yes, contact us to check the quantities available.") },
        { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
        { question: L("أين أجد مكونات المنتج؟", "Where do I find a product's ingredients?"), answer: L("مكونات كل منتج مذكورة في صفحته.", "Each product's ingredients are on its page.") },
        { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("راجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "See the exchange and return policy page.") },
      ],
    },
    // Kit (F-139e): two more hero slides (photos derived: the story photo, then the banner photo).
    slides: [
      {
        alt: L("فرن طوب مشتعل ومجرفة خشبية طويلة وعجين على صوانٍ", "A lit brick oven, a long wooden peel and dough on trays"),
        eyebrow: L("من الفرن", "From the oven"),
        title: L("مخبوزات بمكونات بسيطة", "Bakes with simple ingredients"),
        line: L("مكونات كل منتج مذكورة في صفحته.", "Each product's ingredients are on its page."),
        cta: L("تسوّق الخبز", "Shop bread"),
      },
      {
        alt: L("رف خشبي طويل عليه صفوف من أرغفة الخبز", "A long wooden shelf with rows of loaves"),
        eyebrow: L("المخبوزات", "Our bakes"),
        title: L("خبز ومعجنات وفطائر", "Bread, pastries and pies"),
        line: L("أرغفة وكرواسون وفطائر وبسكويت.", "Loaves, croissants, pies and biscuits."),
        cta: L("كل المنتجات", "All products"),
      },
    ],
    // Kit: the wide banner (`photos.banner`).
    banner: {
      alt: L("رف خشبي طويل عليه أرغفة خبز في صفوف بضوء دافئ", "A long wooden bread shelf with loaves in rows in warm light"),
      eyebrow: L("من الفرن", "From the oven"),
      title: L("خبز ومعجنات من فرننا", "Bread and pastries from our oven"),
      line: L("خبز ومعجنات وفطائر وبسكويت بمكونات مذكورة.", "Bread, pastries, pies and biscuits with listed ingredients."),
      cta: L("تسوّق الآن", "Shop now"),
    },
    // Kit: the photo wall (photos derived: the tiles, then the story photo).
    lookbook: { handle: L(HANDLE, HANDLE), line: L("صور من مخبوزاتنا", "Photos of our bakes") },
    // Kit: the heading over the promises.
    promises: { title: L("قبل أن تطلب", "Before you order"), line: L("مكونات كل منتج واضحة في صفحته.", "Every product's ingredients, clearly on its page.") },
    // Kit: a link to the best sellers, and the about page's name.
    labels: { best: L("الأكثر طلباً", "Most ordered"), about: L("الفرن", "The bakery") },
    // The footer's line about the shop.
    footer: { line: L("خبز ومعجنات وفطائر", "Bread, pastries and pies") },
    custom: {
      // Kit extras some looks draw: a best-sellers tab label.
      "shelf-best-label": L("الخبز", "Bread"),
      // And a centred note.
      "note-eyebrow": L("المكونات", "Ingredients"),
      "note-title": L("دقيق وماء وملح", "Flour, water and salt"),
      "note-text": L("مكونات كل منتج مذكورة في صفحته.", "Each product's ingredients are on its page."),
    },
  },
  productPage: { copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
};
