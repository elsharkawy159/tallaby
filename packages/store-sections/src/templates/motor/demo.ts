/**
 * Motor's demo shop and its own copy: helmets, riding gear, parts, oil and
 * tools, and accessories for motorcycles. Every line names products; no offer,
 * no promise and no safety rating. Pictures: `library-media/editions/motor/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "motor";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "helmets.heading": L("خوذ مغلقة ومفتوحة", "Full or open face"),
    "helmets.button": L("كل الخوذ", "All helmets"),
    "parts.heading": L("فرامل وسلاسل", "Brakes and chains"),
    "parts.button": L("كل قطع الغيار", "All parts"),
    "kit.heading": L("خوذة وسترة وحذاء", "Helmet, jacket, boots"),
    "kit.button": L("كل الملابس", "All riding gear"),
    "bench.heading": L("زيت ومفاتيح وإضاءة", "Oil, wrenches and lights"),
    "bench.button": L("كل الأدوات", "All tools"),
    "bench.image_alt": L("ورشة فيها دراجة نارية على رافعة ولوحة أدوات على الحائط", "A workshop with a motorcycle on a lift and a tool board on the wall"),
    "newsletter.image_alt": L("ثلاث خوذ على رف خشبي", "Three helmets on a wooden shelf"),
  },
  { "bench.image": P("scene-workshop"), "newsletter.image": P("scene-helmets") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("خوذ وملابس قيادة وقطع غيار وزيوت وملحقات", "Helmets, riding gear, parts, oil and accessories")],
  hero: {
    title: L("عدّة الدراجة والراكب", "Bike and rider gear"),
    line: L("مصابيح وسلاسل وكواتم صوت وخوذ وملابس قيادة.", "Headlights, chains, silencers, helmets and riding gear."),
    cta: L("تسوّق العدّة", "Shop the gear"),
    alt: L("دراجة نارية سوداء بأجزاء نحاسية من الجانب", "A black motorcycle with copper parts, seen from the side"),
  },
  categories: { title: L("ماذا ينقص دراجتك؟", "What does your bike need?") },
  products: { primary: { title: L("معلّقة على لوحة الورشة", "Up on the workshop wall") } },
  newsletter: { title: L("قطعة جديدة على اللوحة", "A new piece on the wall"), line: L("رسالة عند إضافة خوذة أو قطعة غيار جديدة.", "A message when a new helmet or part is added.") },
  footer: { line: L("خوذ وملابس قيادة وقطع غيار وزيوت وملحقات للدراجات النارية.", "Helmets, riding gear, parts, oil and accessories for motorcycles.") },
  about: {
    title: L("خوذ وقطع غيار وأدوات", "Helmets, parts and tools"),
    line: L("منتجات للدراجة النارية وراكبها.", "Products for the motorcycle and its rider."),
    text: L(
      "نبيع الخوذ وملابس القيادة وقطع الغيار والزيوت والأدوات وملحقات الدراجات النارية.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell helmets, riding gear, parts, oil, tools and accessories for motorcycles.\nEach product has a page with its description and price.",
    ),
    alt: L("خوذة سوداء على مقعد دراجة نارية", "A black helmet on a motorcycle seat"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن قطعة أو مقاس أو عن طلبك.", "Ask us about a part, a size or your order.") },
  faq: {
    line: L("المقاسات والقطع والطلب.", "Sizes, parts and ordering."),
    items: [
      { question: L("كيف أختار مقاس الخوذة؟", "How do I choose a helmet size?"), answer: L("قس محيط الرأس بشريط قياس، ثم قارنه بالمقاسات في صفحة المنتج.", "Measure around your head with a tape, then compare it with the sizes on the product page.") },
      { question: L("كيف أعرف أن القطعة تناسب دراجتي؟", "How do I know a part fits my bike?"), answer: L("راجع وصف القطعة، أو اسألنا واذكر نوع الدراجة وسنة صنعها.", "Check the part's description, or ask us with your bike's model and year.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-seat"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("موتور", "Motor"),
  description: L("خوذ وملابس قيادة وقطع غيار وملحقات للدراجات النارية.", "Helmets, riding gear, parts and accessories for motorcycles."),
  categories: [
    ["helmets", "خوذ", "Helmets", "modular-helmet"],
    ["gear", "ملابس القيادة", "Riding gear", "riding-boots"],
    ["parts", "قطع غيار", "Parts", "brake-pads"],
    ["workshop", "زيوت وأدوات", "Oil and tools", "tool-box"],
    ["accessories", "ملحقات", "Accessories", "tank-bag"],
  ],
  // Newest first: the first twelve hang on the shadow board. The fifth helmet belongs to the riding kit.
  items: [
    ["riding-gloves", "gear", "قفاز جلد بنّي", "Brown leather gloves", 890, "قفاز جلد بواقٍ صلب فوق المفاصل وحزام عند المعصم.", "Leather gloves with hard knuckle guards and a wrist strap."],
    ["disc-lock", "accessories", "قفل قرص أصفر", "Yellow disc lock", 420, "قفل معدني يثبّت على قرص الفرامل، مع مفتاحين.", "A metal lock that fits on the brake disc, with two keys."],
    ["phone-mount", "accessories", "حامل هاتف للمقود", "Handlebar phone mount", 350, "حامل بأربعة أذرع وحلقة تثبيت على المقود.", "A four-arm holder with a clamp for the handlebar."],
    ["tank-bag", "accessories", "حقيبة خزان الوقود", "Tank bag", 860, "حقيبة سوداء بجيب شفاف للخريطة أو الهاتف.", "A black bag with a clear pocket for a map or phone."],
    ["cycling-sport-glasses", "accessories", "نظارة شمس رياضية", "Sports sunglasses", 380, "إطار أسود وعدسة داكنة عريضة.", "A black frame with one wide dark lens."],
    ["bike-lock", "accessories", "قفل على شكل حرف U", "U-lock with keys", 460, "قفل معدني أسود بمفتاح.", "A black metal lock with a key."],
    ["orange-waist-pack", "accessories", "حقيبة خصر برتقالية", "Orange waist pack", 390, "حقيبة صغيرة بحزام أسود ومشبك.", "A small pack on a black belt with a clip."],
    ["folding-multi-tool", "accessories", "أداة متعددة", "Multi-tool", 520, "كمّاشة تُطوى وفي داخلها أدوات أخرى.", "Folding pliers with more tools inside."],
    ["jump-starter", "accessories", "شاحن تشغيل للبطارية", "Battery jump starter", 1950, "بطارية متنقلة بمشبكين أحمر وأسود.", "A portable battery with a red and a black clamp."],
    ["bike-cover", "accessories", "غطاء دراجة نارية", "Motorcycle cover", 540, "غطاء رمادي مع كيس للحفظ.", "A grey cover with its own storage bag."],
    ["microfibre-towels", "accessories", "مناشف مايكروفايبر", "Microfibre towels", 175, "ثلاث مناشف حمراء ورمادية وسوداء.", "Three towels in red, grey and black."],
    ["key-holder", "accessories", "حافظة مفاتيح جلد", "Leather key case", 260, "حافظة سوداء بحلقة معدنية.", "A black case with a metal clip."],
    ["modular-helmet", "helmets", "خوذة قابلة للفتح", "Flip-up helmet", 2850, "خوذة رمادية يُرفع جزؤها الأمامي مع الزجاج.", "A grey helmet whose front lifts up with the visor."],
    ["open-face-helmet", "helmets", "خوذة مفتوحة كريمية", "Cream open-face helmet", 1650, "خوذة كلاسيكية ببطانة بنّية.", "A classic helmet with a brown lining."],
    ["kids-helmet", "helmets", "خوذة أطفال حمراء", "Red kids' helmet", 980, "خوذة مفتوحة بواقٍ شفاف للوجه.", "An open helmet with a clear face shield."],
    ["full-face-helmet", "helmets", "خوذة مغلقة سوداء", "Black full-face helmet", 2400, "خوذة سوداء غير لامعة بزجاج داكن.", "A matt black helmet with a dark visor."],
    ["copper-open-face-helmet", "helmets", "خوذة مفتوحة برتقالية", "Orange open-face helmet", 1750, "خوذة كلاسيكية برتقالية ببطانة بنّية.", "A classic orange helmet with a brown lining."],
    ["riding-jacket", "gear", "سترة قيادة سوداء", "Black riding jacket", 3200, "سترة بواقيات على الكتف والكوع وشرائط عاكسة.", "A jacket with shoulder and elbow guards and reflective strips."],
    ["knee-guards", "gear", "واقي ركبة وساق", "Knee and shin guards", 720, "زوج واقيات سوداء بأحزمة قابلة للضبط.", "A pair of black guards with adjustable straps."],
    ["riding-boots", "gear", "حذاء قيادة طويل", "Tall riding boots", 2100, "حذاء أسود بنعل سميك وواقٍ عند الكاحل.", "Black boots with a thick sole and ankle guards."],
    ["bar-mirrors", "parts", "مرايا طرف المقود", "Bar-end mirrors", 640, "زوج مرايا مستديرة تركّب على طرفي المقود.", "A pair of round mirrors for the ends of the handlebar."],
    ["exhaust-silencer", "parts", "كاتم صوت عادم", "Exhaust silencer", 1950, "كاتم صوت من المعدن المصقول بحامل تثبيت.", "A brushed metal silencer with a mounting bracket.", { featured: true }],
    ["spark-plugs", "parts", "شمعات إشعال", "Spark plugs", 270, "طقم من ثلاث شمعات إشعال.", "A set of three spark plugs."],
    ["chain-kit", "parts", "طقم سلسلة وتروس", "Chain and sprocket kit", 1480, "سلسلة ذهبية مع ترس أمامي وترس خلفي.", "A gold chain with a front and a rear sprocket.", { featured: true }],
    ["brake-pads", "parts", "فحمات فرامل", "Brake pads", 320, "زوج فحمات لفرامل القرص.", "A pair of pads for disc brakes."],
    ["round-headlight", "parts", "مصباح أمامي مستدير", "Round headlight", 1150, "مصباح بإطار كروم وزجاج مضلّع.", "A headlight with a chrome rim and ribbed glass.", { featured: true }],
    ["rubber-grips", "parts", "مقابض مطاط بنّية", "Brown rubber grips", 240, "زوج مقابض بنقشة بارزة.", "A pair of grips with a raised pattern."],
    ["wrench", "workshop", "مفتاح قابل للضبط", "Adjustable wrench", 210, "مفتاح معدني بفك متحرك.", "A metal wrench with a moving jaw."],
    ["engine-oil", "workshop", "زيت محرك", "Engine oil", 380, "عبوة زيت لمحركات الدراجات النارية.", "A bottle of oil for motorcycle engines."],
    ["tyre-inflator", "workshop", "منفاخ إطارات", "Tyre inflator", 1150, "منفاخ محمول بشاشة وخرطوم.", "A portable inflator with a screen and a hose."],
    ["work-light", "workshop", "كشاف ورشة LED", "LED work light", 690, "كشاف بحامل معدني يقف على الأرض.", "A work light on a metal floor stand."],
    ["tool-box", "workshop", "صندوق عدّة", "Tool box", 420, "صندوق أسود بمقبض وقفل أصفر.", "A black box with a yellow handle and latch."],
    ["screwdriver-set", "workshop", "طقم مفكات", "Screwdriver set", 330, "ستة مفكات على حامل.", "Six screwdrivers on a stand."],
  ],
});
