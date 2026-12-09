/**
 * The fresh produce pack (niche editions, ROADMAP F-90): "Ghait", a fruit
 * and vegetable shop of vegetables, fruits, greens and herbs, and boxes and
 * bundles, bought from farmers every dawn and delivered the same day. Data
 * only; `khodar` draws it.
 *
 * Photos: generated from `docs/systems/editions-photos.md` (received
 * 2026-11-15, checked by eye: no people, hands, labels or logos), in the
 * public `library-media` bucket, `editions/fresh-produce/`: twelve
 * white-background packshots named by slug and eight scenes as
 * `scene-<slot>`.
 *
 * Look: `khodar`, the niche's template (one template per niche). Its hero is
 * a search box; the home shows the category tiles, six best sellers in
 * compact rows and the same-day promise (`custom.promise-*`); no category
 * rows, so three products per category are enough. No `reviews`: a pack
 * holds no invented buyer quotes, and without them `khodar` leaves its quote
 * out.
 */
import { L } from "../../../../designs/_kit";
import { demoStore, handle, phone } from "../../../library-template";
import { editionPhoto } from "../../media";
import type { Edition } from "../../types";

const NICHE = "fresh-produce";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);
const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

/** Category tiles, 3:4, in the categories' order. */
const TILES = [scene("tile-1"), scene("tile-2"), scene("tile-3"), scene("tile-4")];

/** Demo contact details (kit, F-139e): a seller replaces them. */
const PHONE_AR = phone("٠١٠٠ ٠٠٠ ٠٠٠٠");
const PHONE_EN = "+20 100 000 0000";
const EMAIL = "hello@ghait.example";
const HANDLE = handle("@ghait");

export const FRESH_PRODUCE: Edition = {
  niche: NICHE,
  looks: ["khodar"],
  priceBand: { min: 10, max: 600 },
  // Square packshots on pure white: a square white stage shows each pile whole.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  demo: demoStore({
    name: L("غيط", "Ghait"),
    description: L("خضروات وفاكهة وورقيات وصناديق مشكلة.", "Vegetables, fruit, greens and mixed boxes."),
    categories: [
      ["vegetables", "خضروات", "Vegetables", TILES[0]!],
      ["fruits", "فاكهة", "Fruits", TILES[1]!],
      ["greens", "ورقيات وأعشاب", "Greens & herbs", TILES[2]!],
      ["boxes", "صناديق مشكلة", "Boxes & bundles", TILES[3]!],
    ],
    products: [
      ["ripe-tomatoes", "vegetables", "طماطم (١ كيلو)", "Ripe Tomatoes, 1 kg", P("ripe-tomatoes"), 25, { isFeatured: true, rating: 4.8, sold90: 512 }],
      ["egyptian-mangoes", "fruits", "مانجا مصري (١ كيلو)", "Egyptian Mangoes, 1 kg", P("egyptian-mangoes"), 70, { isFeatured: true, rating: 4.9, sold90: 388 }],
      ["molokhia-leaves-bunch", "greens", "ملوخية خضراء (حزمة)", "Fresh Molokhia, Bunch", P("molokhia-leaves-bunch"), 15, { rating: 4.7, sold90: 341 }],
      ["salad-veg-box", "boxes", "بوكس السلطة", "Salad Box", P("salad-veg-box"), 180, { isFeatured: true, rating: 4.8, sold90: 196 }],
      ["baladi-cucumbers", "vegetables", "خيار بلدي (١ كيلو)", "Baladi Cucumbers, 1 kg", P("baladi-cucumbers"), 20, { rating: 4.7, sold90: 466 }],
      ["fresh-guavas", "fruits", "جوافة (١ كيلو)", "Guavas, 1 kg", P("fresh-guavas"), 35, { rating: 4.6, sold90: 254 }],
      ["parsley-dill-bunch", "greens", "بقدونس وشبت (حزمتان)", "Parsley and Dill, 2 Bunches", P("parsley-dill-bunch"), 12, { rating: 4.7, sold90: 402 }],
      ["fruit-mix-basket", "boxes", "سلة فاكهة مشكلة", "Mixed Fruit Basket", P("fruit-mix-basket"), 350, { rating: 4.8, sold90: 121 }],
      ["green-bell-peppers", "vegetables", "فلفل رومي أخضر (١ كيلو)", "Green Bell Peppers, 1 kg", P("green-bell-peppers"), 30, { rating: 4.6, sold90: 298 }],
      ["navel-oranges", "fruits", "برتقال بسرة (١ كيلو)", "Navel Oranges, 1 kg", P("navel-oranges"), 25, { rating: 4.7, sold90: 333 }],
      ["fresh-mint-bunch", "greens", "نعناع (حزمة)", "Fresh Mint, Bunch", P("fresh-mint-bunch"), 10, { rating: 4.8, sold90: 377 }],
      ["potatoes-onions-pack", "boxes", "كيس بطاطس وبصل أحمر", "Potatoes and Red Onions Pack", P("potatoes-onions-pack"), 60, { rating: 4.6, sold90: 214 }],
    ],
  }),
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    tiles: TILES,
    // Drawn by no look today.
    banner: scene("banner"),
    // `khodar`'s about page.
    story: scene("story"),
  },
  copy: {
    announcement: [
      L("خضروات وفاكهة وورقيات", "Vegetables, fruit and greens"),
      L("الوزن والسعر واضحان لكل منتج", "Clear weight and price for every product"),
      L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    ],
    // `best`: the header's link to the best sellers (`khodar`).
    labels: { search: L("ابحث عن طماطم، مانجا، ملوخية…", "Search tomatoes, mango, molokhia…"), best: L("الأكثر طلبًا", "Most ordered") },
    nav: [
      { label: L("خضروات", "Vegetables"), href: search("كيلو") },
      { label: L("ورقيات", "Greens"), href: search("حزمة") },
      { label: L("صناديق", "Boxes"), href: search("بوكس") },
      { label: L("فاكهة", "Fruits"), href: search("مانجا") },
    ],
    hero: {
      alt: L("صناديق خضروات وفاكهة طازجة تحت مظلة في السوق", "Crates of fresh vegetables and fruit under a market awning"),
      eyebrow: L("خضروات وفاكهة طازجة", "Fresh produce"),
      title: L("ماذا تحتاج اليوم؟", "What do you need today?"),
      line: L("طماطم، مانجا، ملوخية", "Tomatoes, mango, molokhia"),
      cta: L("تسوّق الخضروات", "Shop vegetables"),
      // Kit (F-139e): three short tags, a second button (on `atara`, to `nav.1`: the greens) and a small note.
      badges: [L("خضروات", "Vegetables"), L("فاكهة", "Fruit"), L("ورقيات", "Greens")],
      cta2: L("تسوّق الورقيات", "Shop greens"),
      note: L("الوزن والسعر في صفحة كل منتج.", "Weight and price on every product page."),
    },
    categories: { title: L("تسوّق حسب القسم", "Shop by category"),
      eyebrow: L("الأقسام", "Categories"),
      line: L("خضروات وفاكهة وورقيات وصناديق مشكلة.", "Vegetables, fruit, greens and mixed boxes."),
    },
    products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الخضروات والفاكهة الأكثر طلبًا.", "Our most-ordered fruit and vegetables.") } },
    story: {
      alt: L("عربة خشبية عليها صناديق خضروات في حقل أخضر ونخيل", "A wooden cart of vegetable crates in a green field with palm trees"),
      eyebrow: L("من الحقل", "From the field"),
      title: L("خضروات وفاكهة من الموسم", "Produce in season"),
      text: L("نختار الخضروات والفاكهة بعناية ونفرزها قبل التغليف.", "We choose fruit and vegetables with care and sort them before packing."),
      cta: L("تسوّق الصناديق", "Shop boxes"),
    },
    trust: [
      { title: L("الوزن واضح", "Clear weights"), line: L("لكل منتج وزنه وسعره", "Weight and price for every product") },
      { title: L("تشكيلة متنوعة", "A full range"), line: L("خضروات وفاكهة وورقيات", "Vegetables, fruit and greens") },
      { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
    newsletter: {
      title: L("خضروات الموسم أولًا بأول", "The season's produce as it lands"),
      line: L("رسالة أسبوعية عن خضروات وفاكهة الموسم.", "A weekly letter with what is in season."),
      eyebrow: L("نشرة غيط", "The Ghait letter"),
      note: L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
      interests: [L("الخضروات", "Vegetables"), L("الفاكهة", "Fruit"), L("الورقيات", "Greens"), L("الصناديق", "Boxes")],
    },
    about: {
      line: L("خضروات وفاكهة طازجة.", "Fresh fruit and vegetables."),
      alt: L("عربة خشبية عليها صناديق خضروات في حقل أخضر ونخيل", "A wooden cart of vegetable crates in a green field with palm trees"),
      eyebrow: L("من الحقل", "From the field"),
      title: L("خضروات وفاكهة من الموسم", "Produce in season"),
      text: L(
        "نقدّم خضروات وفاكهة الموسم والورقيات والصناديق المشكلة، ونذكر وزن كل منتج وسعره في صفحته.",
        "We offer seasonal fruit and vegetables, greens and mixed boxes, with each product's weight and price on its page.",
      ),
      more: L("ولأي سؤال عن طلبك، تواصل معنا.", "For any question about your order, contact us."),
      cta: L("تسوّق الصناديق", "Shop boxes"),
    },
    contact: {
      title: L("تواصل معنا", "Contact us"),
      line: L("اسألنا عن أي منتج أو طلب.", "Ask us about any product or order."),
      heading: L("اسأل عن طلب أو صندوق", "Ask about an order or a box"),
      // Demo values (kit): a seller replaces them.
      phone: L(PHONE_AR, PHONE_EN),
      email: L(handle(EMAIL), EMAIL),
      address: L("حدائق الأهرام، الجيزة", "Hadayek El Ahram, Giza"),
      hours: L("كل يوم، ٨ ص – ٨ م", "Every day, 8am to 8pm"),
    },
    faq: {
      line: L("الطلبات والصناديق والمنتجات.", "Orders, boxes and products."),
      question: L("كيف تُحسب أوزان المنتجات؟", "How are products weighed?"),
      answer: L("يُذكر وزن كل منتج في صفحته، وقد يختلف قليلًا حسب حجم الثمار.", "Each product's weight is on its page, and it may vary slightly with the size of the produce."),
      items: [
        { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
        { question: L("كم تكلفة الشحن ومدته؟", "What are the shipping cost and time?"), answer: L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout.") },
        { question: L("كيف تُحسب الأوزان؟", "How are products weighed?"), answer: L("وزن كل منتج في صفحته، وقد يختلف قليلًا حسب حجم الثمار.", "Each weight is on its page and may vary slightly with size.") },
        { question: L("ماذا يوجد في الصندوق المشكل؟", "What is in a mixed box?"), answer: L("محتوى كل صندوق ووزنه مذكوران في صفحته.", "Each box's contents and weight are on its page.") },
        { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("راجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "See the exchange and return policy page.") },
      ],
    },
    // Kit (F-139e): two more hero slides (photos derived: the story photo, then the banner photo).
    slides: [
      {
        alt: L("عربة خشبية عليها صناديق خضروات في حقل أخضر ونخيل", "A wooden cart of vegetable crates in a green field with palm trees"),
        eyebrow: L("من الحقل", "From the field"),
        title: L("خضروات وفاكهة من الموسم", "Produce in season"),
        line: L("وزن كل منتج وسعره في صفحته.", "Each product's weight and price on its page."),
        cta: L("تسوّق الخضروات", "Shop vegetables"),
      },
      {
        alt: L("صف طويل في حقل عند الغروب وصناديق خضروات على الحافة", "A long field row at sunset with crates of produce at the edge"),
        eyebrow: L("الصناديق", "Boxes"),
        title: L("صناديق خضروات وفاكهة مشكلة", "Mixed boxes of fruit and vegetables"),
        line: L("محتوى كل صندوق ووزنه في صفحته.", "Each box's contents and weight on its page."),
        cta: L("تسوّق الصناديق", "Shop boxes"),
      },
    ],
    // Kit: the wide banner (`photos.banner`).
    banner: {
      alt: L("صف طويل في حقل عند الغروب وصناديق خضروات وفاكهة على الحافة", "A long field row at golden hour with crates of produce at the edge"),
      eyebrow: L("خضروات وفاكهة", "Fruit and vegetables"),
      title: L("خضروات وفاكهة وورقيات", "Vegetables, fruit and greens"),
      line: L("الوزن والسعر واضحان لكل منتج.", "Clear weight and price for every product."),
      cta: L("تسوّق الآن", "Shop now"),
    },
    // Kit: four points, one per category (photos derived: the tiles, in order); on `loaf`, a checklist of their titles.
    features: {
      eyebrow: L("ما نقدّمه", "What we carry"),
      title: L("خضروات وفاكهة وورقيات وصناديق", "Vegetables, fruit, greens and boxes"),
      line: L("وزن كل منتج وسعره في صفحته.", "Each product's weight and price on its page."),
      items: [
        { title: L("خضروات بالكيلو", "Vegetables by the kilo"), line: L("طماطم وخيار وفلفل رومي.", "Tomatoes, cucumbers and peppers."), alt: L("طماطم وخيار في صندوق خشبي", "Tomatoes and cucumbers in a wooden crate") },
        { title: L("فاكهة الموسم", "Fruit in season"), line: L("مانجا وجوافة وبرتقال.", "Mango, guava and oranges."), alt: L("مانجا وجوافة في سلة من القش", "Mangoes and guavas in a straw basket") },
        { title: L("ورقيات وأعشاب", "Greens and herbs"), line: L("ملوخية ونعناع وبقدونس بالحزمة.", "Molokhia, mint and parsley by the bunch."), alt: L("حزم أعشاب وملوخية في برطمان ماء على حافة نافذة", "Bunches of herbs and molokhia in a jar of water on a sill") },
        { title: L("صناديق مشكلة", "Mixed boxes"), line: L("محتوى كل صندوق في صفحته.", "Each box's contents on its page."), alt: L("صندوق خضروات أبيض مفتوح أمام باب", "An open white produce box by a door") },
      ],
    },
    // Kit: the photo wall (photos derived: the tiles, then the story photo).
    lookbook: { handle: L(HANDLE, HANDLE), line: L("صور من تشكيلتنا", "Photos from our range") },
    // Kit: the heading over the promises.
    promises: { title: L("قبل أن تطلب", "Before you order"), line: L("الوزن والسعر واضحان لكل منتج.", "Clear weight and price for every product.") },
    custom: {
      // `khodar`: the delivery promise, three steps.
      "promise-title": L("كيف تطلب", "How to order"),
      "promise-time-1": L("١", "1"),
      "promise-step-1": L("اختر الخضروات والفاكهة", "Pick your produce"),
      "promise-time-2": L("٢", "2"),
      "promise-step-2": L("راجع السلة", "Review your basket"),
      "promise-time-3": L("٣", "3"),
      "promise-step-3": L("أكمل الطلب", "Check out"),
    },
  },
  productPage: { copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("يكمل الطبق", "Completes the dish") } },
};
