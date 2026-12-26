/**
 * Mukhayyam's demo store and its own copy: tents, bedding, lanterns, cooking
 * gear, camp furniture, bags and tools. Every line names the goods; nothing
 * promises how a tent holds in the weather, a delivery or an offer. Pictures:
 * `library-media/editions/mukhayyam/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "mukhayyam";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "lantern.heading": L("ضوء بعد الغروب", "Light after sunset"),
    "lantern.image_alt": L("فانوس معدني بشعلة صغيرة", "A metal oil lantern with a small flame"),
    "mat.heading": L("معدات الرحلة قطعة قطعة", "The kit, piece by piece"),
    "hills.heading": L("شاي وشواء على النار", "Kettles and grills"),
    "folds.heading": L("حقائب للمشي الطويل", "Packs for long walks"),
    "folds.image_alt": L("خيمة خضراء وكرسي على الشاطئ وقت الغروب", "A green tent and a chair on the beach at sunset"),
    "newsletter.image_alt": L("خيمة ونار في الصحراء ليلًا", "A tent and a fire in the desert at night"),
  },
  { "lantern.image": P("cut-lantern"), "folds.image": P("scene-hero-wide"), "newsletter.image": P("scene-banner") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("خيام وفوانيس ومواقد وحقائب للرحلات", "Tents, lanterns, stoves and packs")],
  hero: {
    title: L("خيمة بين الكثبان", "A tent in the dunes"),
    line: L("خيام وأكياس نوم وفوانيس ومواقد للرحلات.", "Tents, sleeping bags, lanterns and stoves for your next trip."),
    cta: L("تسوّق معدات التخييم", "Shop camping gear"),
    alt: L("خيمة برتقالية مضاءة من الداخل", "An orange dome tent lit from inside"),
  },
  categories: { title: L("خيام وإضاءة وطبخ", "Tents, light and cooking") },
  products: { primary: { title: L("من الخيمة إلى القمة", "From tent to summit") } },
  newsletter: { title: L("معدات جديدة وصلت", "New gear has arrived"), line: L("رسالة عند وصول معدات جديدة.", "A message when new gear arrives.") },
  footer: { line: L("خيام وفوانيس ومواقد وحقائب للرحلات.", "Tents, lanterns, stoves and packs.") },
  about: {
    title: L("متجر لمعدات التخييم", "A camping gear shop"),
    line: L("خيام وإضاءة وأدوات طبخ وحقائب.", "Tents, lighting, cooking gear and packs."),
    text: L(
      "نختار معدات التخييم والرحلات: من الخيمة وكيس النوم إلى الفانوس والموقد وحقيبة الظهر.\nتجد الخامة والوصف في صفحة كل منتج.",
      "We choose gear for camping and trips, from tents and sleeping bags to lanterns, stoves and packs.\nEach product's page tells you what it is made of.",
    ),
    alt: L("خيمة وكراسي ومعدات تخييم على رفوف المتجر", "A tent, chairs and camping gear on the shop's shelves"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن خيمة أو عن طلبك.", "Ask us about a tent or your order.") },
  faq: {
    line: L("المعدات والطلب والتوصيل.", "Gear, ordering and delivery."),
    items: [
      { question: L("كيف أختار الخيمة؟", "How do I choose a tent?"), answer: L("ابدأ بعدد الأشخاص، ثم قارنه بالمقاس المكتوب في صفحة الخيمة.", "Start with how many of you there are, then compare it with the size on the tent's page.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-story"), custom: OWN.photos },
};

/** The first seven are the stops on the trail map, the next nine lie on the mat. */
export const DEMO = flagshipDemo({
  key: KEY,
  name: L("مخيّم", "Mukhayyam"),
  description: L("خيام وفوانيس ومواقد وحقائب للرحلات.", "Tents, lanterns, stoves and packs."),
  categories: [
    ["tents", "خيام ومفارش", "Tents and bedding", "teal-dome-tent"],
    ["lighting", "إضاءة", "Lighting", "led-camp-lantern"],
    ["cooking", "طبخ وشواء", "Cooking and grill", "steel-kettle"],
    ["furniture", "أثاث التخييم", "Camp furniture", "folding-camp-chair"],
    ["bags", "حقائب", "Bags", "olive-canvas-backpack"],
    ["tools", "أدوات وماء", "Tools and water", "rope-coil"],
  ],
  items: [
    ["teal-dome-tent", "tents", "خيمة خضراء", "Green dome tent", 2650, "خيمة بشكل قبة ونوافذ شبكية وأعمدة قابلة للفك.", "A dome tent with mesh windows and poles that come apart."],
    ["water-canteen", "tools", "قارورة ماء بحزام", "Canteen on a strap", 480, "قارورة معدنية بغلاف لبّاد وحزام للكتف.", "A metal canteen in felt with a shoulder strap."],
    ["rope-coil", "tools", "حبل برتقالي", "Orange rope", 290, "حبل مجدول ملفوف بشريطين.", "A braided rope held by two bands."],
    ["folding-camp-chair", "furniture", "كرسي قابل للطي", "Folding chair", 780, "كرسي بمسندين وحامل للكوب.", "A chair with two arms and a cup holder."],
    ["sand-sleeping-bag", "tents", "كيس نوم رملي", "Sand sleeping bag", 1150, "كيس مبطّن يُلف ويُغلق بحزامين.", "A padded bag that rolls up under two straps."],
    ["soft-flask-handheld", "tools", "زجاجة ماء بمقبض", "Hand-held flask", 260, "زجاجة لينة بحزام أزرق لليد.", "A soft flask with a blue hand strap."],
    ["hammock", "tents", "أرجوحة مخططة", "Striped hammock", 890, "قماش مخطط وحبال للتعليق.", "Striped cloth with ropes to hang it."],
    ["cool-box", "furniture", "صندوق تبريد", "Cool box", 1650, "صندوق معزول بمقبض علوي وقفلين.", "An insulated box with a top handle and two latches."],
    ["folding-multi-tool", "tools", "أداة متعددة", "Multi-tool", 520, "كمّاشة تُطوى وفي داخلها أدوات أخرى.", "Folding pliers with more tools inside."],
    ["cycling-sport-glasses", "tools", "نظارة شمس رياضية", "Sports sunglasses", 380, "إطار أسود وعدسة داكنة عريضة.", "A black frame with one wide dark lens."],
    ["inflatable-sleeping-pad", "tents", "مرتبة قابلة للنفخ", "Inflatable mat", 960, "مرتبة برتقالية بخطوط عرضية وصمام للنفخ.", "An orange ribbed mat with an air valve."],
    ["insulated-sports-bottle", "tools", "زجاجة ماء معدنية", "Water bottle", 340, "زجاجة بيضاء بغطاء أزرق ومقبض.", "A white bottle with a blue lid and handle."],
    ["folding-camp-table", "furniture", "طاولة قابلة للطي", "Folding table", 1100, "سطح من الألومنيوم وأرجل تُطوى.", "An aluminium top on folding legs."],
    ["spinning-fishing-rod", "tools", "سنارة صيد ببكرة", "Rod and reel", 1280, "سنارة سوداء ببكرة ومقبض مبطّن.", "A black rod with a reel and a padded grip."],
    ["camping-cot", "furniture", "سرير قابل للطي", "Folding cot", 1450, "سرير من قماش أخضر على هيكل معدني.", "Green cloth on a metal frame."],
    ["orange-dome-tent", "tents", "خيمة برتقالية", "Orange dome tent", 2900, "خيمة بشكل قبة وباب واسع بسحّاب.", "A dome tent with a wide zipped door.", { featured: true, sold: 40 }],
    ["oil-lantern", "lighting", "فانوس معدني", "Metal oil lantern", 650, "فانوس زيت بزجاج ومقبض للتعليق.", "An oil lantern with a glass and a hanging handle."],
    ["headlamp", "lighting", "مصباح للرأس", "Headlamp", 360, "مصباح على حزام مطاطي يُعدّل.", "A lamp on an adjustable elastic strap."],
    ["led-camp-lantern", "lighting", "فانوس LED", "LED lantern", 420, "فانوس رمادي بمقبض وزر تشغيل.", "A grey lantern with a handle and a power button."],
    ["led-work-light", "lighting", "كشاف بحامل", "Flood light on a stand", 690, "كشاف أصفر على حامل يميل.", "A yellow flood light on a tilting stand."],
    ["steel-kettle", "cooking", "إبريق شاي أسود", "Black camp kettle", 420, "إبريق معدني بمقبض علوي وغطاء.", "A metal kettle with a top handle and a lid."],
    ["fire-pit", "cooking", "موقد حطب", "Wood fire pit", 1350, "وعاء معدني على ثلاث أرجل.", "A metal bowl on three legs."],
    ["portable-charcoal-grill", "cooking", "شواية فحم صغيرة", "Small charcoal grill", 980, "شواية بشبكة معدنية وأرجل تُطوى.", "A grill with a metal grate and folding legs."],
    ["nesting-cookware-set", "cooking", "طقم أواني متداخلة", "Nesting cook set", 740, "أوانٍ يدخل بعضها في بعض بمقابض تُطوى.", "Pots that stack inside each other, with folding handles."],
    ["single-burner-gas-stove", "cooking", "موقد غاز صغير", "Small gas stove", 560, "شعلة واحدة فوق أسطوانة صغيرة.", "A single burner on a small canister."],
    ["enamel-mug", "cooking", "كوب معدني كريمي", "Cream enamel mug", 160, "كوب مطلي بحافة زرقاء.", "An enamelled mug with a blue rim."],
    ["red-hiking-backpack", "bags", "حقيبة جبلية حمراء", "Red hiking pack", 2150, "حزام خصر وأشرطة جانبية وغطاء علوي.", "A hip belt, side straps and a top lid."],
    ["olive-canvas-backpack", "bags", "حقيبة ظهر زيتية", "Olive canvas backpack", 1650, "قماش مشمّع وأحزمة جلد وغطاء يُلف.", "Waxed canvas, leather straps and a roll top."],
    ["blue-hiking-daypack", "bags", "حقيبة مشي زرقاء", "Blue daypack", 980, "حقيبة خفيفة بحبل أمامي وجيوب شبكية.", "A light pack with a front cord and mesh pockets."],
    ["yellow-dry-bag", "bags", "حقيبة صفراء تُلف", "Yellow roll-top bag", 620, "فتحة تُلف وتُغلق بمشبك وحزام للكتف.", "A roll top that clips shut, with a shoulder strap."],
    ["orange-waist-pack", "bags", "حقيبة خصر برتقالية", "Orange waist pack", 380, "حقيبة صغيرة بحزام أسود ومشبك.", "A small pack on a black belt with a clip."],
  ],
});
