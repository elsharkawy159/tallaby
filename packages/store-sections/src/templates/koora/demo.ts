/**
 * Koora's demo store and its own content (`koora` with no niche pack): the
 * tree look's football shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-21): balls on
 * turf, cones, an agility ladder, bibs, goals and nets, and folded blank team
 * shirts. No players, no legs or feet, no brand logos; no new photo. Hero:
 * the goal on an empty pitch (33537003), as before; banner: the goal on a
 * grass pitch (18026260); about: the balls and cones (6658150).
 *
 * Gone with the tree look: the captains' messages (no invented reviews).
 * The theme's name is the Egyptian word for a ball, so its own copy writes
 * «كرة» (the Liquid checks refuse a theme whose name is in its copy).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  goal: pexels(33537003, 1600),
  goalSmall: pexels(33537003, 900),
  goalNight: pexels(37391237, 900),
  parkGoal: pexels(18026260, 900),
  parkGoalWide: pexels(18026260, 1600),
  teamShirts: pexels(18199559, 900),
  threeBalls: pexels(36618476, 900),
  twoBalls: pexels(21792470, 900),
  leatherBall: pexels(38275739, 900),
  ballsBibs: pexels(27915834, 900),
  ballsCones: pexels(6658150, 900),
  ballsConesWide: pexels(6658150, 1200),
  cones: pexels(2128220, 900),
  ladder: pexels(13204961, 900),
};

/** Koora's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أطقم وكرات وأدوات تمرين", "Kits, balls and training gear"),
    L("المقاسات والكميات في صفحة كل منتج", "Sizes and quantities on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("كرات وأطقم وأدوات تمرين لكرة القدم.", "Balls, kits and training gear for football.") },
  hero: {
    alt: L("مرمى في ملعب خالٍ", "A goal on an empty pitch"),
    eyebrow: L("طلبات الفرق", "Team orders"),
    title: L("جهّز الفريق كله", "Kit out the whole team"),
    line: L("أطقم وكرات وأقماع وشباك مرمى بمقاسات وكميات تناسب الفرق.", "Kits, balls, cones and goal nets in sizes and quantities for teams."),
    cta: L("تسوّق الأطقم", "Shop kits"),
  },
  categories: { title: L("جهّز الفريق", "Kit out the team") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("الأطقم والكرات التي تطلبها الفرق أكثر.", "The kits and balls teams order most.") } },
  banner: {
    alt: L("مرمى في ملعب عشبي", "A goal on a grass pitch"),
    eyebrow: L("الملعب", "The pitch"),
    title: L("مرامٍ وشباك للملعب", "Goals and nets for the pitch"),
    line: L("مرامٍ متنقلة وشباك وأقماع للتمرين والمباريات.", "Portable goals, nets and cones for training and matches."),
    cta: L("تسوّق المرامي", "Shop goals"),
  },
  features: {
    title: L("طلب لفريق كامل", "Ordering for a whole team"),
    items: [
      { title: L("اختر الطقم", "Choose the kit"), line: L("اختر الطقم والكرات والأدوات التي يحتاجها الفريق.", "Choose the kit, balls and gear the team needs.") },
      { title: L("المقاسات والكميات", "Sizes and quantities"), line: L("أضف كل مقاس بالكمية المطلوبة إلى السلة.", "Add each size in the quantity you need to the cart.") },
      { title: L("ملاحظة الطلب", "The order note"), line: L("اكتب أي تفاصيل للطلب في ملاحظة الطلب.", "Write any details in the order note.") },
      { title: L("أكمل الطلب", "Place the order"), line: L("أدخل العنوان ورقم الهاتف وأكمل الطلب.", "Enter the address and phone number and place the order.") },
    ],
  },
  trust: [
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("جدول المقاسات لكل طقم", "A size chart for every kit") },
    { title: L("تشكيلة كاملة", "A full range"), line: L("أطقم وكرات ومرامٍ وأدوات", "Kits, balls, goals and gear") },
    { title: L("كميات للفرق", "Team quantities"), line: L("اطلب المقاسات والكميات معًا", "Order sizes and quantities together") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new arrivals first"),
    line: L("نراسلك عند وصول أطقم وكرات جديدة.", "We write when new kits and balls arrive."),
  },
  about: {
    line: L("أدوات كرة القدم للفرق والأكاديميات.", "Football gear for teams and academies."),
    alt: L("كرات وأقماع على عشب", "Balls and cones on grass"),
    title: L("أدوات كرة القدم للفرق", "Football gear for teams"),
    text: L(
      "أطقم وكرات وأدوات تمرين بمقاسات وكميات تناسب الفرق.\nتواصل معنا لأي سؤال عن طلب فريقك.",
      "Kits, balls and training gear in sizes and quantities for teams.\nContact us with any question about your team order.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسأل عن مقاس أو منتج أو طلب فريق.", "Ask about a size, a product or a team order."),
  },
  faq: {
    line: L("طلبات الفرق والمقاسات والكميات.", "Team orders, sizes and quantities."),
    items: [
      { question: L("كيف أطلب لفريق كامل؟", "How do I order for a whole team?"), answer: L("أضف المقاسات والكميات إلى السلة، واكتب أي تفاصيل في ملاحظة الطلب.", "Add the sizes and quantities to the cart and write any details in the order note.") },
      { question: L("أين أجد مقاسات الأطقم؟", "Where do I find kit sizes?"), answer: L("جدول المقاسات في صفحة كل طقم.", "Each kit's page has its size chart.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.goal, tall: PHOTOS.goalSmall },
    banner: PHOTOS.parkGoalWide,
    story: PHOTOS.ballsConesWide,
  },
};

export const DEMO = demoStore({
  name: L("متجر كورة", "Koora Shop"),
  description: L("كرات وأطقم وأدوات تمرين لكرة القدم.", "Balls, kits and training gear for football."),
  categories: [
    // Training gear first, so the category carousel (the 1st category) shows a full row.
    ["training", "أدوات تمرين", "Training gear", PHOTOS.cones],
    ["kits", "أطقم الفرق", "Team kits", PHOTOS.teamShirts],
    ["balls", "كرات", "Balls", PHOTOS.threeBalls],
    ["goals", "مرامٍ وشباك", "Goals & nets", PHOTOS.goalSmall],
    ["bibs", "صدريات تمرين", "Bibs", PHOTOS.ballsBibs],
    ["leather", "كرات جلد", "Leather balls", PHOTOS.leatherBall],
    ["agility", "رشاقة", "Agility", PHOTOS.ladder],
    ["academy", "أطقم أكاديمية", "Academy sets", PHOTOS.ballsCones],
  ],
  products: [
    ["printed-team-kit", "kits", "طقم فريق كامل", "Full Team Kit", PHOTOS.teamShirts, 650, { isFeatured: true, rating: 4.8, sold90: 260 }],
    ["training-bibs", "bibs", "طقم صدريات تمرين (١٠ قطع)", "Training Bibs (10)", PHOTOS.ballsBibs, 480, { sold90: 90 }],
    ["match-ball-3", "balls", "كرات تمرين مقاس ٥ (٣ قطع)", "Training Balls Size 5 (3)", PHOTOS.threeBalls, 1350, { compareAtPrice: 1500, rating: 4.7, sold90: 140 }],
    ["five-a-side-ball", "balls", "كرة خماسي", "Five-a-Side Ball", PHOTOS.twoBalls, 520, { isFeatured: true, sold90: 210 }],
    ["classic-leather-ball", "leather", "كرة جلد كلاسيكية", "Classic Leather Ball", PHOTOS.leatherBall, 790, { sold90: 44 }],
    ["marker-cones", "training", "أقماع تمرين (٥٠ قطعة)", "Marker Cones (50)", PHOTOS.cones, 320, { sold90: 170 }],
    ["agility-ladder-4m", "training", "سلم رشاقة ٤ متر", "Agility Ladder 4 m", PHOTOS.ladder, 290, { sold90: 64 }],
    ["training-bibs-5", "training", "صدريات تمرين (٥ قطع)", "Training Bibs (5)", PHOTOS.ballsBibs, 260, { sold90: 58 }],
    ["drill-balls-cones-set", "training", "طقم تمارين كرات وأقماع", "Drill Set, Balls and Cones", PHOTOS.ballsCones, 1450, { sold90: 19 }],
    ["agility-ladder", "agility", "سلم رشاقة ٦ متر", "Agility Ladder 6 m", PHOTOS.ladder, 390, { sold90: 120 }],
    ["academy-set", "academy", "طقم أكاديمية كرات وأقماع", "Academy Balls & Cones Set", PHOTOS.ballsCones, 2650, { compareAtPrice: 2950, sold90: 26 }],
    ["portable-goal", "goals", "مرمى متنقل ٣×٢ متر", "Portable Goal 3×2 m", PHOTOS.parkGoal, 4200, { inStock: false, sold90: 8 }],
    ["goal-net-pair", "goals", "زوج شباك مرمى", "Goal Net Pair", PHOTOS.goalNight, 1100, { sold90: 30 }],
  ],
});
