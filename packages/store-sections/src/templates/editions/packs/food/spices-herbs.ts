/**
 * The spices and herbs pack (niche editions, ROADMAP F-90): "Hawag", an
 * attar's shop of ground spices, blends and whole spices, herbs and herbal
 * teas, and honey and natural oils, ground on the day of the order. Data
 * only; `atara` draws it.
 *
 * Photos: generated from `docs/systems/editions-photos.md` (received
 * 2026-11-15, checked by eye: plain unlabelled jars and bags, no people,
 * hands, lettering or logos), in the public `library-media` bucket,
 * `editions/spices-herbs/`: twelve white-background packshots named by slug
 * and eight scenes as `scene-<slot>`. The black seed oil packshot came back
 * with a small jar of seeds and a jar of honey beside the bottle, so the
 * product is the set it shows.
 *
 * Look: `atara`, the niche's template (one template per niche). Its home
 * shows the category list, four best sellers and a lead text
 * (`custom.lead-*`); no category rows, so three products per category are
 * enough. No `reviews`: a pack holds no invented buyer quotes, and without
 * them `atara` leaves its reviews out.
 */
import { L } from "../../../../designs/_kit";
import { demoStore, handle, phone } from "../../../library-template";
import { editionPhoto } from "../../media";
import type { Edition } from "../../types";

const NICHE = "spices-herbs";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);
const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

/** Category tiles, 3:4, in the categories' order. */
const TILES = [scene("tile-1"), scene("tile-2"), scene("tile-3"), scene("tile-4")];

/** Demo contact details (kit, F-139e): a seller replaces them. */
const PHONE_AR = phone("٠١٠٠ ٠٠٠ ٠٠٠٠");
const PHONE_EN = "+20 100 000 0000";
const EMAIL = "hello@hawag.example";
const HANDLE = handle("@hawag");

export const SPICES_HERBS: Edition = {
  niche: NICHE,
  looks: ["atara"],
  priceBand: { min: 30, max: 600 },
  // Square packshots on pure white: a square white stage shows each jar whole.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  demo: demoStore({
    name: L("حوّاج", "Hawag"),
    description: L("توابل وخلطات وأعشاب وعسل وزيوت.", "Spices, blends, herbs, honey and oils."),
    categories: [
      ["ground", "توابل مطحونة", "Ground spices", TILES[0]!],
      ["blends", "خلطات وتوابل صحيحة", "Blends & whole spices", TILES[1]!],
      ["herbs", "أعشاب ومشروبات", "Herbs & herbal teas", TILES[2]!],
      ["honey-oils", "عسل وزيوت", "Honey & natural oils", TILES[3]!],
    ],
    products: [
      ["ground-cumin-jar", "ground", "كمون مطحون (٢٥٠ جم)", "Ground Cumin, 250 g", P("ground-cumin-jar"), 85, { isFeatured: true, rating: 4.9, sold90: 342 }],
      ["dukkah-mix-jar", "blends", "دُقة مصرية (٢٥٠ جم)", "Egyptian Dukkah, 250 g", P("dukkah-mix-jar"), 95, { isFeatured: true, rating: 4.8, sold90: 276 }],
      ["dried-hibiscus-karkade", "herbs", "كركديه أسواني (٢٥٠ جم)", "Dried Hibiscus, 250 g", P("dried-hibiscus-karkade"), 70, { rating: 4.8, sold90: 298 }],
      ["clover-honey-jar", "honey-oils", "عسل برسيم (١ كيلو)", "Clover Honey, 1 kg", P("clover-honey-jar"), 320, { isFeatured: true, rating: 4.9, sold90: 214 }],
      ["black-pepper-jar", "ground", "فلفل أسود حبوب (٢٠٠ جم)", "Black Peppercorns, 200 g", P("black-pepper-jar"), 120, { rating: 4.7, sold90: 231 }],
      ["kofta-spice-blend", "blends", "خلطة كفتة (٢٥٠ جم)", "Kofta Spice Blend, 250 g", P("kofta-spice-blend"), 90, { rating: 4.7, sold90: 187 }],
      ["dried-mint-jar", "herbs", "نعناع مجفف (١٠٠ جم)", "Dried Mint, 100 g", P("dried-mint-jar"), 55, { rating: 4.6, sold90: 165 }],
      ["black-seed-oil-bottle", "honey-oils", "طقم زيت حبة البركة بالحبة والعسل", "Black Seed Oil Set with Seeds and Honey", P("black-seed-oil-bottle"), 380, { rating: 4.7, sold90: 96 }],
      ["ground-coriander", "ground", "كزبرة مجففة مطحونة (٢٥٠ جم)", "Ground Coriander, 250 g", P("ground-coriander"), 60, { rating: 4.6, sold90: 178 }],
      ["cinnamon-sticks-bundle", "blends", "قرفة عيدان (٢٠٠ جم)", "Cinnamon Sticks, 200 g", P("cinnamon-sticks-bundle"), 110, { rating: 4.7, sold90: 154 }],
      ["chamomile-flowers", "herbs", "بابونج (١٠٠ جم)", "Chamomile Flowers, 100 g", P("chamomile-flowers"), 65, { rating: 4.6, sold90: 132 }],
      ["black-seeds-jar", "honey-oils", "حبة البركة (٢٥٠ جم)", "Black Seeds, 250 g", P("black-seeds-jar"), 75, { compareAtPrice: 85, rating: 4.7, sold90: 143 }],
    ],
  }),
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    tiles: TILES,
    // Drawn by no look today.
    banner: scene("banner"),
    // `atara`'s about page.
    story: scene("story"),
  },
  copy: {
    announcement: [
      L("توابل وخلطات وأعشاب", "Spices, blends and herbs"),
      L("الوزن والسعر واضحان لكل منتج", "Clear weight and price for every product"),
      L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    ],
    nav: [
      { label: L("التوابل", "Spices"), href: "/products" },
      { label: L("العسل", "Honey"), href: search("عسل") },
    ],
    hero: {
      alt: L("جوال كركديه وأوانٍ للتوابل وزعفران على طاولة خشبية", "A sack of hibiscus and bowls of spices and saffron on a wooden table"),
      eyebrow: L("توابل وأعشاب", "Spices and herbs"),
      title: L("توابل وخلطات وأعشاب", "Spices, blends and herbs"),
      line: L("كمون وكزبرة ودُقة وكركديه في عبوات محكمة.", "Cumin, coriander, dukkah and hibiscus in sealed packs."),
      cta: L("تسوّق التوابل", "Shop spices"),
      // `atara`: the hero's second button (to `nav.1`).
      cta2: L("تسوّق العسل", "Shop honey"),
      // Kit (F-139e): three short tags and a small note.
      badges: [L("توابل", "Spices"), L("أعشاب", "Herbs"), L("عسل وزيوت", "Honey and oils")],
      note: L("وزن كل عبوة في صفحتها.", "Every pack's weight is on its page."),
    },
    // `eyebrow`: the small label over the categories' title (`atara`).
    categories: { title: L("تسوّق حسب الرف", "Shop by shelf"), eyebrow: L("الرفوف", "The shelves"),
      line: L("توابل مطحونة وخلطات وأعشاب وعسل وزيوت.", "Ground spices, blends, herbs, honey and oils."),
    },
    products: {
      primary: {
        eyebrow: L("مختارات", "Picks"),
        title: L("الأكثر طلبًا", "Most ordered"),
        line: L("التوابل والأعشاب الأكثر طلبًا.", "Our most-ordered spices and herbs."),
      },
    },
    story: {
      alt: L("متجر عطارة فيه برطمانات وأدراج خشبية وهاون نحاسي", "An attar's shop with jars, wooden drawers and a brass mortar"),
      eyebrow: L("من العطارة", "From the shop"),
      title: L("توابل مطحونة وصحيحة", "Ground and whole spices"),
      text: L("نقدّم التوابل مطحونة وصحيحة، ونذكر وزن كل عبوة في صفحتها.", "We offer ground and whole spices, with each pack's weight on its page."),
      cta: L("تسوّق التوابل", "Shop spices"),
    },
    trust: [
      { title: L("الوزن واضح", "Clear weights"), line: L("لكل عبوة وزنها وسعرها", "Weight and price for every pack") },
      { title: L("تشكيلة متنوعة", "A full range"), line: L("توابل وأعشاب وعسل وزيوت", "Spices, herbs, honey and oils") },
      { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
    newsletter: {
      title: L("خلطة الشهر", "The blend of the month"),
      line: L("رسالة شهرية فيها خلطة ووصفة بها.", "A monthly letter with a blend and a recipe for it."),
      eyebrow: L("نشرة حوّاج", "The Hawag letter"),
      note: L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
      interests: [L("التوابل", "Spices"), L("الخلطات", "Blends"), L("الأعشاب", "Herbs"), L("العسل والزيوت", "Honey and oils")],
    },
    footer: { line: L("توابل وخلطات وأعشاب وعسل.", "Spices, blends, herbs and honey.") },
    about: {
      line: L("عطارة للتوابل والأعشاب.", "An attar's for spices and herbs."),
      alt: L("متجر عطارة فيه برطمانات وأدراج خشبية وهاون نحاسي", "An attar's shop with jars, wooden drawers and a brass mortar"),
      eyebrow: L("حكايتنا", "Our story"),
      title: L("توابل وأعشاب مختارة", "Chosen spices and herbs"),
      text: L(
        "نقدّم التوابل المطحونة والصحيحة والخلطات والأعشاب والعسل والزيوت، ونذكر وزن كل عبوة ومكوناتها في صفحتها.",
        "We offer ground and whole spices, blends, herbs, honey and oils, with each pack's weight and contents on its page.",
      ),
      more: L("ولأي سؤال عن المنتجات، تواصل معنا.", "For any question about our products, contact us."),
      cta: L("تسوّق التوابل", "Shop spices"),
    },
    contact: {
      title: L("تواصل معنا", "Contact us"),
      line: L("اسأل عن خلطة أو كمية كبيرة.", "Ask about a blend or a large quantity."),
      heading: L("اسأل عن خلطة أو كمية", "Ask about a blend or a quantity"),
      // Demo values (kit): a seller replaces them.
      phone: L(PHONE_AR, PHONE_EN),
      email: L(handle(EMAIL), EMAIL),
      address: L("الحسين، القاهرة", "El Hussein, Cairo"),
      hours: L("كل يوم، ١٠ ص – ١٠ م", "Every day, 10am to 10pm"),
    },
    faq: {
      line: L("التوابل والتخزين وطريقة الطلب.", "Spices, storage and ordering."),
      question: L("كيف أخزّن التوابل؟", "How should I store spices?"),
      answer: L("في برطمان محكم بعيدًا عن الضوء والحرارة.", "In a closed jar away from light and heat."),
      items: [
        { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
        { question: L("ما وزن العبوة؟", "How much is in a pack?"), answer: L("وزن كل عبوة مذكور في صفحتها.", "Each pack's weight is on its page.") },
        { question: L("ماذا تحتوي الخلطة؟", "What is in a blend?"), answer: L("مكونات كل خلطة مذكورة في صفحتها.", "Each blend's contents are on its page.") },
        { question: L("كم تكلفة الشحن ومدته؟", "What are the shipping cost and time?"), answer: L("تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout.") },
        { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("راجع سياسة الاستبدال والاسترجاع في صفحة السياسات.", "See the exchange and return policy page.") },
      ],
    },
    // Kit (F-139e): two more hero slides (photos derived: the story photo, then the banner photo).
    slides: [
      {
        alt: L("متجر عطارة فيه أدراج خشبية وبرطمانات زجاجية وهاون نحاسي", "An attar's shop with wooden drawers, glass jars and a brass mortar"),
        eyebrow: L("من العطارة", "From the shop"),
        title: L("توابل مطحونة وصحيحة", "Ground and whole spices"),
        line: L("وزن كل عبوة في صفحتها.", "Each pack's weight on its page."),
        cta: L("تسوّق التوابل", "Shop spices"),
      },
      {
        alt: L("صف طويل من أجولة التوابل المفتوحة على طاولة", "A long row of open spice sacks on a counter"),
        eyebrow: L("الخلطات", "Blends"),
        title: L("خلطات لكل طبخة", "Blends for every dish"),
        line: L("دُقة وخلطة كفتة وقرفة عيدان.", "Dukkah, kofta blend and cinnamon sticks."),
        cta: L("كل المنتجات", "All products"),
      },
    ],
    // Kit: the wide banner (`photos.banner`).
    banner: {
      alt: L("صف طويل من أجولة التوابل المفتوحة على طاولة خشبية", "A long row of open spice sacks on a wooden counter"),
      eyebrow: L("توابل وأعشاب", "Spices and herbs"),
      title: L("توابل وخلطات وأعشاب", "Spices, blends and herbs"),
      line: L("الوزن والسعر واضحان لكل عبوة.", "Clear weight and price for every pack."),
      cta: L("تسوّق الآن", "Shop now"),
    },
    // Kit: four points, one per category (photos derived: the tiles, in order); on `loaf`, a checklist of their titles.
    features: {
      eyebrow: L("ما نقدّمه", "What we carry"),
      title: L("توابل وأعشاب وعسل", "Spices, herbs and honey"),
      line: L("وزن كل عبوة وسعرها في صفحتها.", "Each pack's weight and price on its page."),
      items: [
        { title: L("توابل مطحونة", "Ground spices"), line: L("كمون وكزبرة وفلفل أسود.", "Cumin, coriander and black pepper."), alt: L("أكوام صغيرة من الكمون والكركم والكزبرة على لوح حجري", "Small heaps of cumin, turmeric and coriander on a slate board") },
        { title: L("خلطات وتوابل صحيحة", "Blends and whole spices"), line: L("دُقة وخلطة كفتة وقرفة.", "Dukkah, kofta blend and cinnamon."), alt: L("عيدان قرفة ويانسون نجمي ودُقة في أطباق صغيرة", "Cinnamon sticks, star anise and dukkah in small dishes") },
        { title: L("أعشاب ومشروبات", "Herbs and herbal teas"), line: L("كركديه ونعناع وبابونج.", "Hibiscus, mint and chamomile."), alt: L("كوب كركديه أحمر بجوار كركديه مجفف ونعناع", "A glass of hibiscus beside dried hibiscus and mint") },
        { title: L("عسل وزيوت", "Honey and oils"), line: L("عسل برسيم وزيت وحبة البركة.", "Clover honey, oil and black seeds."), alt: L("برطمان عسل بملعقة عسل بجوار زجاجة زيت", "A honey jar with a dipper beside a bottle of oil") },
      ],
    },
    // Kit: the photo wall (photos derived: the tiles, then the story photo).
    lookbook: { handle: L(HANDLE, HANDLE), line: L("صور من العطارة", "Photos from our shop") },
    // Kit: the heading over the promises.
    promises: { title: L("قبل أن تطلب", "Before you order"), line: L("الوزن والسعر واضحان لكل عبوة.", "Clear weight and price for every pack.") },
    custom: {
      // `atara`: the lead text, three short paragraphs.
      "lead-1": L(
        "توابل مطحونة وصحيحة وخلطات جاهزة لكل طبخة.",
        "Ground and whole spices and ready blends for every dish.",
      ),
      "lead-2": L("كل عبوة موزونة ومغلقة بإحكام.", "Every pack is weighed and sealed."),
      "lead-3": L("ووزن كل عبوة مذكور في صفحتها.", "And each pack's weight is on its page."),
    },
  },
  productPage: { copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("يكمل الطبق", "Completes the dish") } },
};
