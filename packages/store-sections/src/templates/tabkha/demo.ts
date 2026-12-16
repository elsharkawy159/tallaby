/**
 * Tabkha's demo store and its own content (`tabkha`, the `homemade-food`
 * niche, native: no niche pack): Rehan Kitchen, a home cook's trays of main
 * dishes, ready-to-cook food, sides and pickles, and homemade desserts.
 *
 * Photos: generated with Codex on 2026-12-16 from the `homemade-food` brief in
 * `docs/systems/editions-photos.md` (Wave 14), with the scene palette moved to
 * the theme's (rice white, molokhia green, tomato, saffron, vine-leaf green;
 * not terracotta). Checked by eye: no people, hands or text; packshots are one
 * dish on pure white from the same 45° angle, set to one size (the dish in a
 * 900px box on 1200 x 1200 white) and uploaded as `<slug>-v2.webp`. Uploaded to
 * `library-media/editions/homemade-food/` (`editionPhoto`). Slots: the hero
 * collage's main photo is `scene-hero-tall` (molokhia with bread), its second
 * photo `scene-hero-wide` (the table spread); the categories' tiles are
 * `scene-tile-1..4` in category order (the menu shows the first beside it);
 * the how-to-order band's photo is `scene-banner` (the long table); the story
 * and the About page share `scene-story` (the kitchen).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the dishes, true for any home cook; the
 * tray size and how many it serves are the seller's to write on each dish's
 * page, so the copy only says where to find them; ordering a day ahead is
 * said as a recommendation. No ratings, counts or services. `sold90` only
 * orders the best sellers; it is never shown. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

export const NICHE = "homemade-food";
/** The packshots went up again as `<slug>-v2` (2026-12-16): the first upload showed a seam where its white margin was cropped. */
const photo = (slug: string) => editionPhoto(NICHE, `${slug}-v2`);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Tabkha's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("يُفضّل الطلب قبل موعدك بيوم", "Order a day before you need it")],
  hero: {
    alt: L("قدر ملوخية مع خبز بلدي وأرز", "A pot of molokhia with baladi bread and rice"),
    title: L("محشي وبشاميل وملوخية", "Mahshi, béchamel and molokhia"),
    line: L("أطباق بيتية وأكل جاهز للطهي وحلويات، اطلبها قبل موعدك بيوم.", "Home-cooked dishes, ready-to-cook food and desserts. Order a day ahead."),
    cta: L("تصفّح الأطباق", "See the dishes"),
  },
  // The collage's second photo (`photos.hero.wide`) and its alt.
  slides: [{ alt: L("سفرة عليها صينية محشي ومكرونة بشاميل وسلطات من أعلى", "A table of mahshi, macarona béchamel and salads from above") }],
  categories: {
    title: L("قائمة الأطباق", "The menu"),
    line: L("أطباق رئيسية، أكل جاهز للطهي، مقبلات وحلويات.", "Main dishes, ready-to-cook food, sides and desserts."),
  },
  products: {
    primary: {
      title: L("الأكثر طلبًا", "Most ordered"),
      line: L("أكثر الأطباق طلبًا من المطبخ.", "The dishes ordered most from the kitchen."),
    },
  },
  // How to order (the `steps` band): a real sequence, the day-ahead step written as a recommendation.
  features: {
    title: L("كيف تطلب؟", "How to order"),
    line: L("حجم الصينية وما تكفيه مذكوران في صفحة كل طبق.", "Each dish's page gives the tray size and how many it serves."),
    items: [
      { title: L("اختر أطباقك", "Pick your dishes"), line: L("تصفّح القائمة وأضف ما تريد إلى السلة.", "Browse the menu and add what you want to your cart.") },
      { title: L("اطلب قبلها بيوم", "Order a day ahead"), line: L("يُفضّل الطلب قبل الموعد الذي تريده بيوم.", "Order a day before the day you need it.") },
      { title: L("أدخل بياناتك", "Add your details"), line: L("اكتب العنوان ورقم الهاتف.", "Enter your address and phone number.") },
      { title: L("أكّد الطلب", "Confirm"), line: L("راجع الطلب واختر طريقة الدفع.", "Review your order and choose how to pay.") },
    ],
  },
  banner: { alt: L("سفرة طويلة عليها أطباق بيتية من أعلى", "A long table of home-cooked dishes from above") },
  story: {
    alt: L("مطبخ بيتي فيه قدور على الموقد وخضار مقطّعة وعلب طعام", "A home kitchen with pots on the stove, chopped vegetables and food containers"),
    eyebrow: L("من مطبخنا", "From our kitchen"),
    title: L("أطباق بيتية في صوانٍ وقدور", "Home-cooked dishes in trays and pots"),
    text: L(
      "في صفحة كل طبق مكوناته وحجم الصينية، لتطلب الكمية التي تناسبك.",
      "Each dish's page lists what is in it and the tray size, so you can order the right amount.",
    ),
    cta: L("تصفّح القائمة", "Browse the menu"),
  },
  newsletter: {
    title: L("أخبار المطبخ", "Kitchen news"),
    line: L("رسالة عن الأطباق الجديدة.", "A letter about new dishes."),
  },
  footer: { line: L("أطباق بيتية وأكل جاهز للطهي وحلويات.", "Home-cooked dishes, ready-to-cook food and desserts.") },
  about: {
    line: L("مطبخ بيتي لأطباق رئيسية وحلويات.", "A home kitchen of main dishes and desserts."),
    alt: L("مطبخ بيتي فيه قدور على الموقد وخضار مقطّعة", "A home kitchen with pots on the stove and chopped vegetables"),
    title: L("أطباق بيتية من مطبخنا", "Home-cooked dishes from our kitchen"),
    text: L(
      "نطبخ المحشي والمكرونة بالبشاميل والملوخية، ونجهّز أكلًا جاهزًا للطهي وحلويات بيتية.\nوفي صفحة كل طبق مكوناته وحجم الصينية.",
      "We cook mahshi, macarona béchamel and molokhia, and prepare ready-to-cook food and homemade desserts.\nEach dish's page lists what is in it and the tray size.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي طبق أو عن طلب كبير لمناسبة.", "Ask us about any dish or a large order for an occasion."),
  },
  faq: {
    line: L("الطلب والأطباق.", "Ordering and the dishes."),
    items: [
      { question: L("متى أطلب؟", "When should I order?"), answer: L("يُفضّل أن تطلب قبل الموعد الذي تريده بيوم.", "Order a day before the day you need it.") },
      { question: L("كم فردًا تكفي الصينية؟", "How many does a tray serve?"), answer: L("حجم كل صينية وما تكفيه مذكوران في صفحة الطبق.", "Each dish's page gives the tray size and how many it serves.") },
      { question: L("كيف أحفظ الأكل الجاهز للطهي؟", "How do I store the ready-to-cook food?"), answer: L("طريقة الحفظ مذكورة في صفحة كل منتج.", "Each product's page says how to store it.") },
      { question: L("هل يمكنني طلب كمية كبيرة؟", "Can I order a large quantity?"), answer: L("نعم، تواصل معنا لمعرفة الكميات المتاحة.", "Yes, contact us to check the quantities available.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-tall") }, story: scene("story"), banner: scene("banner") },
};

const catalogue = demoStore({
  name: L("مطبخ ريحان", "Rehan Kitchen"),
  description: L("أطباق بيتية وأكل جاهز للطهي ومقبلات وحلويات.", "Home-cooked dishes, ready-to-cook food, sides and desserts."),
  categories: [
    ["main-dishes", "أطباق رئيسية", "Main dishes", scene("tile-1")],
    ["ready-to-cook", "جاهز للطهي", "Ready to cook", scene("tile-2")],
    ["sides-pickles", "مقبلات ومخللات", "Sides & pickles", scene("tile-3")],
    ["desserts", "حلويات بيتية", "Homemade desserts", scene("tile-4")],
  ],
  // Newest first. Best sellers (`sold90`): the mahshi, the béchamel, the kofta and the basbousa; the library grid shows
  // the next four (molokhia, sambousek, chicken, rice pudding). The sides are the 3rd category, the home's rail: none
  // of them is in either grid; priciest first, it opens with the rice.
  products: [
    ["mahshi-tray", "main-dishes", "صينية محشي مشكّل", "Mixed Mahshi Tray", photo("mahshi-tray"), 450, { isFeatured: true, sold90: 520 }],
    ["macarona-bechamel-tray", "main-dishes", "مكرونة بالبشاميل", "Macarona Béchamel", photo("macarona-bechamel-tray"), 380, { sold90: 480 }],
    ["molokhia-pot", "main-dishes", "ملوخية في طاجن", "Molokhia Clay Pot", photo("molokhia-pot"), 150, { sold90: 300 }],
    ["kofta-skewers-box", "ready-to-cook", "أصابع كفتة جاهزة للشوي", "Kofta Skewers, Ready to Grill", photo("kofta-skewers-box"), 420, { sold90: 410 }],
    ["sambousek-box", "ready-to-cook", "سمبوسك جاهز للقلي", "Sambousek, Ready to Fry", photo("sambousek-box"), 220, { sold90: 260 }],
    ["marinated-chicken-tray", "ready-to-cook", "دجاج متبّل جاهز للطهي", "Marinated Chicken, Ready to Cook", photo("marinated-chicken-tray"), 320, { sold90: 200 }],
    ["vermicelli-rice-pot", "sides-pickles", "أرز بالشعرية", "Rice with Vermicelli", photo("vermicelli-rice-pot"), 110, { sold90: 140 }],
    ["mixed-pickles-jar", "sides-pickles", "مخلل مشكّل", "Mixed Pickles Jar", photo("mixed-pickles-jar"), 90, { sold90: 120 }],
    ["baba-ghanoush-bowl", "sides-pickles", "بابا غنوج", "Baba Ghanoush", photo("baba-ghanoush-bowl"), 75, { sold90: 90 }],
    ["basbousa-tray", "desserts", "صينية بسبوسة باللوز", "Basbousa Tray with Almonds", photo("basbousa-tray"), 250, { sold90: 360 }],
    ["rice-pudding-cups", "desserts", "٤ أكواب أرز باللبن", "Rice Pudding, 4 Cups", photo("rice-pudding-cups"), 120, { sold90: 180 }],
    ["ghorayeba-plate", "desserts", "غريبة بالزبدة", "Butter Ghorayeba", photo("ghorayeba-plate"), 180, { sold90: 100 }],
  ],
});

/** No ratings: a template shows no invented figures (as Loaf's demo). */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
