/**
 * Core's demo store and its own content (`core` with no niche pack): Core Gym
 * Supply, the tree look's strength shop and catalogue. One change: the
 * kettlebell set with its rack is now the most ordered (it was 6th), so the
 * main grid (best sellers) leads with the newest product as the tree look's
 * hero did.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-20): kettlebell
 * racks, dumbbells, plates, ropes and mats. No people and no brand marks; no
 * new photo. Hero: the kettlebell rack (14502821), as before; banner and
 * about: the home gym (27195989).
 *
 * Gone with the tree look: the numbers band (gyms served, tonnes a year,
 * a rating: invented figures) and the buyers' quotes (no invented reviews).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * weights, materials and sizes, no fitness or health claim. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  kettlebellRack: pexels(14502821, 900),
  kettlebellRackTall: pexels(14502821, 1200),
  greyKettlebells: pexels(13863727, 900),
  grassKettlebells: pexels(8978325, 900),
  hexDumbbells: pexels(29224210, 900),
  blueDumbbells: pexels(4793245, 900),
  vinylDumbbells: pexels(5412247, 900),
  matDumbbells: pexels(5412251, 900),
  ropes: pexels(6339721, 900),
  bands: pexels(16695681, 900),
  gymRoom: pexels(27195989, 1600),
  gymRoomSmall: pexels(27195989, 900),
};

/** Core's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أوزان وحوامل وأرضيات", "Weights, racks and flooring"),
    L("الوزن والمقاس في صفحة كل منتج", "Weight and size on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("معدات قوة للصالات الرياضية والمنازل.", "Strength equipment for gyms and homes.") },
  hero: {
    alt: L("حامل كيتل بيل بستة أوزان", "A kettlebell rack with six weights"),
    eyebrow: L("معدات القوة", "Strength equipment"),
    title: L("حديد لكل تمرين", "Iron for every workout"),
    line: L("كيتل بيل ودمبل وحوامل وأرضيات، والوزن والمقاس في صفحة كل منتج.", "Kettlebells, dumbbells, racks and flooring, with the weight and size on every product page."),
    cta: L("تسوّق المعدات", "Shop equipment"),
  },
  categories: { title: L("تسوّق حسب التمرين", "Shop by training") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("المعدات التي يختارها العملاء أكثر.", "The equipment customers pick most.") } },
  banner: {
    alt: L("صالة منزلية فيها أوزان وسجادة تمرين", "A home gym with weights and mats"),
    eyebrow: L("الصالة المنزلية", "Home gym"),
    title: L("جهّز صالتك في البيت", "Set up a gym at home"),
    line: L("أوزان وحوامل وسجاد تمرين وأرضيات لمساحة البيت.", "Weights, racks, mats and flooring for a room at home."),
    cta: L("تسوّق الصالة المنزلية", "Shop home gym"),
  },
  features: {
    title: L("في صفحة كل منتج", "On every product page"),
    items: [
      { title: L("الوزن", "Weight"), line: L("وزن كل قطعة أو كل طقم بالكيلوجرام.", "The weight of each piece or set in kilograms.") },
      { title: L("الخامة", "Material"), line: L("حديد زهر أو نيوبرين أو فينيل أو مطاط.", "Cast iron, neoprene, vinyl or rubber.") },
      { title: L("المقاس", "Size"), line: L("أبعاد الحوامل والسجاد والأرضيات.", "The size of racks, mats and flooring.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن المعدات.", "Contact us with any question about equipment.") },
    ],
  },
  trust: [
    { title: L("أوزان واضحة", "Clear weights"), line: L("الوزن والخامة لكل منتج", "Weight and material for every product") },
    { title: L("تشكيلة كاملة", "A full range"), line: L("أوزان وحوامل وأرضيات", "Weights, racks and flooring") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new arrivals first"),
    line: L("نراسلك عند وصول معدات جديدة.", "We write when new equipment arrives."),
  },
  about: {
    line: L("معدات قوة للصالات الرياضية والمنازل.", "Strength equipment for gyms and homes."),
    alt: L("صالة منزلية فيها أوزان وسجادة تمرين", "A home gym with weights and mats"),
    title: L("حديد متين لكل تمرين", "Solid iron for every workout"),
    text: L(
      "نختار أوزانًا وحوامل وأرضيات بمواصفات واضحة للصالات والمنازل.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We choose weights, racks and flooring with clear specs for gyms and homes.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن الأوزان والمقاسات.", "Ask about weights and sizes."),
  },
  faq: {
    line: L("الأوزان والمقاسات والطلبات.", "Weights, sizes and orders."),
    items: [
      { question: L("كيف أختار الوزن المناسب؟", "How do I choose the right weight?"), answer: L("الأوزان والمقاسات في صفحة كل منتج، وتواصل معنا لأي سؤال.", "Each product's page lists its weights and sizes; contact us with any question.") },
      { question: L("هل تُباع الأوزان فرادى أم أزواجًا؟", "Are weights sold singly or in pairs?"), answer: L("صفحة كل منتج تقول إن كان قطعة واحدة أو زوجًا أو طقمًا.", "Each product's page says whether it is one piece, a pair or a set.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.kettlebellRackTall, tall: PHOTOS.kettlebellRackTall },
    banner: PHOTOS.gymRoom,
    story: PHOTOS.gymRoom,
  },
};

export const DEMO = demoStore({
  name: L("كور جيم سبلاي", "Core Gym Supply"),
  description: L("معدات قوة للصالات الرياضية والمنازل.", "Strength equipment for gyms and homes."),
  categories: [
    ["kettlebells", "كيتل بيل", "Kettlebells", PHOTOS.greyKettlebells],
    ["dumbbells", "دمبل", "Dumbbells", PHOTOS.hexDumbbells],
    ["functional", "تمارين وظيفية", "Functional", PHOTOS.ropes],
    ["racks", "حوامل ورفوف", "Racks & storage", PHOTOS.kettlebellRack],
    ["bands", "أحزمة مقاومة", "Resistance bands", PHOTOS.bands],
    ["mats", "سجاد تمرين وأرضيات", "Mats & flooring", PHOTOS.matDumbbells],
    ["home-gym", "الصالة المنزلية", "Home gym", PHOTOS.gymRoomSmall],
    ["outdoor", "تمارين خارجية", "Outdoor training", PHOTOS.grassKettlebells],
  ],
  products: [
    // The most ordered now (it was 6th), so the best-sellers grid leads with the newest product.
    ["kettlebell-set-rack", "kettlebells", "طقم كيتل بيل بالحامل", "Kettlebell Set with Rack", PHOTOS.kettlebellRack, 9800, { isFeatured: true, rating: 4.9, sold90: 240 }],
    ["cast-kettlebell-pair", "kettlebells", "زوج كيتل بيل حديد زهر", "Cast Kettlebell Pair", PHOTOS.greyKettlebells, 1850, { sold90: 120 }],
    ["outdoor-kettlebells", "outdoor", "كيتل بيل للحديقة", "Outdoor Kettlebells", PHOTOS.grassKettlebells, 1450, { compareAtPrice: 1700, sold90: 52 }],
    ["hex-dumbbell-set", "dumbbells", "طقم دمبل سداسي", "Hex Dumbbell Set", PHOTOS.hexDumbbells, 6400, { isFeatured: true, rating: 4.8, sold90: 96 }],
    ["neoprene-dumbbells", "dumbbells", "دمبل نيوبرين", "Neoprene Dumbbells", PHOTOS.blueDumbbells, 520, { sold90: 210 }],
    ["vinyl-dumbbell-pair", "dumbbells", "زوج دمبل فينيل", "Vinyl Dumbbell Pair", PHOTOS.vinylDumbbells, 380, { sold90: 140 }],
    ["battle-rope", "functional", "حبل تمارين ١٢ متر", "Battle Rope 12 m", PHOTOS.ropes, 1950, { rating: 4.7, sold90: 40 }],
    ["band-set-pro", "bands", "طقم أحزمة مقاومة احترافي", "Pro Band Set", PHOTOS.bands, 560, { sold90: 115 }],
    ["mat-and-weights-bundle", "mats", "مجموعة سجادة وأوزان", "Mat & Weights Bundle", PHOTOS.matDumbbells, 1250, { inStock: false, sold90: 33 }],
    ["home-gym-package", "home-gym", "مجموعة الصالة المنزلية", "Home Gym Package", PHOTOS.gymRoomSmall, 24500, { compareAtPrice: 28000, sold90: 12 }],
    ["dumbbell-storage-rack", "racks", "حامل دمبل ٣ أدوار", "3-Tier Dumbbell Rack", PHOTOS.kettlebellRack, 3900, { sold90: 27 }],
    ["dumbbell-pair-5kg", "dumbbells", "زوج دمبل ٥ كجم", "5 kg Dumbbell Pair", PHOTOS.matDumbbells, 690, { sold90: 20 }],
  ],
});
