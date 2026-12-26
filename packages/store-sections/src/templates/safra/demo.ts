/**
 * Safra's demo store and its own copy: suitcases, backpacks, travel bags,
 * hiking packs, travel accessories and wallets. Every line names the goods;
 * nothing promises a cabin size an airline accepts, a delivery or an offer.
 * Pictures: `library-media/editions/safra/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "safra";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "packing.heading": L("قبل إغلاق الحقيبة", "Before you zip it"),
    "packing.image_alt": L("أكياس تنظيم ووسادة سفر وحافظة جواز على قماش أبيض", "Packing cubes, a travel pillow and a passport holder on white linen"),
    "trips.title_1": L("حقيبة للطائرة", "For the flight"),
    "trips.image_1_alt": L("حقيبة سفر بيضاء مع حقيبة ظهر وحقيبة جلد", "A white suitcase with a backpack and a leather bag"),
    "trips.title_2": L("حقيبة للجبل", "For the trail"),
    "trips.image_2_alt": L("حقيبة ظهر على صخرة أمام الجبال", "A backpack on a rock facing the mountains"),
    "windows.heading": L("حقائب لرحلة قصيرة", "Short-trip bags"),
    "tags.heading": L("جاهزة للسفر", "Ready to travel"),
    "newsletter.image_alt": L("حقيبتان أمام نافذة مطار عند الغروب", "Two bags by an airport window at sunset"),
  },
  {
    "hero.plane": P("cut-plane"),
    "packing.image": P("scene-packing"),
    "trips.image_1": P("scene-cabin"),
    "trips.image_2": P("scene-trail"),
    "newsletter.image": P("scene-airport"),
  },
);

export const CONTENT: LookDefaults = {
  announcement: [L("حقائب سفر وظهر ومستلزمات الرحلة", "Suitcases, backpacks and travel gear")],
  hero: {
    title: L("احزم حقيبتك", "Pack your bag"),
    line: L("حقائب سفر بعجلات، وحقائب ظهر، وكل ما يوضع فيها.", "Suitcases on wheels, backpacks, and everything that goes inside."),
    cta: L("تسوّق الحقائب", "Shop the bags"),
    alt: L("حقيبة سفر زرقاء صلبة بعجلات ومقبض مرفوع", "A blue hard-shell suitcase with its handle up"),
  },
  categories: { title: L("أي حقيبة لرحلتك؟", "Choose your bag") },
  products: { primary: { title: L("على سير الحقائب", "On the baggage belt") } },
  newsletter: { title: L("حقيبة جديدة وصلت", "A new bag has landed"), line: L("رسالة عند وصول حقائب جديدة.", "A message when new bags arrive.") },
  footer: { line: L("حقائب سفر وظهر ومستلزمات الرحلة.", "Suitcases, backpacks and travel gear.") },
  about: {
    title: L("متجر لكل رحلة", "A shop for every trip"),
    line: L("حقائب سفر وظهر ومستلزمات.", "Suitcases, backpacks and travel gear."),
    text: L(
      "نختار حقائب السفر والظهر ومستلزمات الرحلة: من الحقيبة الصلبة بعجلات إلى أكياس التنظيم والمحافظ.\nتجد الخامة والوصف في صفحة كل منتج.",
      "We choose suitcases, backpacks and travel gear, from hard shells on wheels to packing cubes and wallets.\nEach product's page tells you what it is made of.",
    ),
    alt: L("حقيبة سفر بيضاء مع حقيبة ظهر وحقيبة جلد", "A white suitcase with a backpack and a leather bag"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن حقيبة أو عن طلبك.", "Ask us about a bag or your order.") },
  faq: {
    line: L("المقاسات والطلب والتوصيل.", "Sizes, ordering and delivery."),
    items: [
      { question: L("كيف أختار مقاس الحقيبة؟", "How do I choose a size?"), answer: L("راجع شروط شركة الطيران، ثم قارنها بمقاس الحقيبة في صفحتها.", "Check your airline's rules, then compare them with the size on the bag's page.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-case") }, story: P("scene-cabin"), custom: OWN.photos },
};

/** The newest products come first: they ride the belt. Best sellers (`sold`) hang as tags. */
export const DEMO = flagshipDemo({
  key: KEY,
  name: L("سَفرة", "Safra"),
  description: L("حقائب سفر وظهر ومستلزمات الرحلة.", "Suitcases, backpacks and travel gear."),
  categories: [
    ["suitcases", "حقائب سفر", "Suitcases", "orange-hard-suitcase"],
    ["backpacks", "حقائب ظهر", "Backpacks", "black-laptop-backpack"],
    ["travel-bags", "حقائب سفر قماش وجلد", "Travel bags", "brown-leather-weekender"],
    ["hiking", "معدات المشي", "Hiking gear", "red-hiking-backpack"],
    ["accessories", "مستلزمات السفر", "Accessories", "grey-travel-pillow"],
    ["wallets", "محافظ", "Wallets", "navy-zip-wallet"],
  ],
  items: [
    ["white-hard-cabin-suitcase", "suitcases", "حقيبة سفر بيضاء", "White suitcase", 2200, "هيكل أبيض صلب بأضلاع طولية ومقبض علوي.", "A white ribbed hard shell with a top handle."],
    ["olive-canvas-backpack", "hiking", "حقيبة ظهر قماش زيتية", "Olive canvas backpack", 1650, "قماش مشمّع وأحزمة جلد وغطاء يُلف.", "Waxed canvas, leather straps and a roll top."],
    ["yellow-hard-suitcase", "suitcases", "حقيبة سفر صفراء", "Yellow suitcase", 2300, "هيكل صلب غير لامع بأضلاع عرضية ومقبض يُرفع.", "A matte hard shell with a pull-up handle."],
    ["blue-hiking-daypack", "hiking", "حقيبة مشي زرقاء", "Blue daypack", 980, "حقيبة خفيفة بحبل مطاطي أمامي وجيوب شبكية.", "A light pack with a front elastic cord and mesh pockets."],
    ["orange-hard-suitcase", "suitcases", "حقيبة سفر برتقالية", "Orange suitcase", 2450, "هيكل صلب لامع بأضلاع طولية وأربع عجلات مزدوجة.", "A glossy hard shell with ribs and four double wheels."],
    ["red-hiking-backpack", "hiking", "حقيبة جبلية حمراء", "Red hiking pack", 2150, "حزام خصر وأشرطة جانبية وغطاء علوي.", "A hip belt, side straps and a top lid."],
    ["sand-kids-school-backpack", "backpacks", "حقيبة ظهر رملية", "Sand backpack", 720, "قماش سميك وجيب أمامي وجيوب جانبية.", "Thick fabric with front and side pockets."],
    ["coral-kids-suitcase", "suitcases", "حقيبة سفر صغيرة", "Small coral suitcase", 1450, "حقيبة صغيرة بأركان مدورة وعجلات بيضاء.", "A small case with round corners and white wheels."],
    ["grey-everyday-backpack", "backpacks", "حقيبة ظهر رمادية", "Grey backpack", 890, "جيب أمامي وأحزمة مبطّنة.", "A front pocket and padded straps."],
    ["black-laptop-backpack", "backpacks", "حقيبة للكمبيوتر المحمول", "Laptop backpack", 1150, "جيب داخلي للكمبيوتر وجيوب جانبية.", "An inner laptop sleeve and side pockets."],
    ["teal-large-suitcase", "suitcases", "حقيبة سفر كبيرة", "Large teal suitcase", 3100, "حقيبة كبيرة بخطوط مائلة وعجلات تدور.", "A large case with slanted ridges and turning wheels."],
    ["grey-luggage-set", "suitcases", "طقم ثلاث حقائب سفر", "Three-piece luggage set", 6400, "ثلاثة مقاسات من الحقيبة نفسها.", "Three sizes of the same case."],
    ["navy-hard-medium-suitcase", "suitcases", "حقيبة سفر كحلية", "Navy suitcase", 2550, "هيكل صلب بأضلاع عرضية ومقبض معدني.", "A ribbed hard shell with a metal handle."],
    ["olive-soft-suitcase", "suitcases", "حقيبة سفر قماش", "Soft olive suitcase", 1950, "قماش زيتي وجيب أمامي وأربع عجلات.", "Olive fabric, a front pocket and four wheels.", { sold: 96 }],
    ["blue-cabin-suitcase", "suitcases", "حقيبة سفر زرقاء", "Blue suitcase", 2650, "هيكل صلب لامع وأركان سوداء ومقبض يُرفع.", "A glossy hard shell with black corners and a pull-up handle.", { featured: true }],
    ["yellow-dry-bag", "hiking", "حقيبة مقاومة للماء", "Yellow dry bag", 620, "فتحة تُلف وتُغلق بمشبك وحزام للكتف.", "A roll top that clips shut, with a shoulder strap."],
    ["packing-cubes-set", "accessories", "أربعة أكياس تنظيم", "Packing cubes", 540, "أربعة مقاسات بسحّاب وغطاء شبكي.", "Four sizes with zips and mesh tops."],
    ["grey-travel-pillow", "accessories", "وسادة سفر", "Travel pillow", 320, "وسادة للرقبة بقماش ناعم وزر إغلاق.", "A soft neck pillow with a snap."],
    ["sleep-eye-mask", "accessories", "قناع للنوم", "Sleep mask", 140, "قناع مبطّن بشريط مطاطي.", "A padded mask on an elastic strap."],
    ["travel-adapter", "accessories", "محوّل كهرباء للسفر", "Travel adapter", 390, "مكعب أبيض بأطراف قابلة للسحب.", "A white cube with slide-out pins."],
    ["luggage-padlock", "accessories", "قفل للحقيبة", "Luggage padlock", 160, "قفل صغير بأقراص للأرقام.", "A small lock with number dials."],
    ["luggage-tags-pair", "accessories", "بطاقتا اسم للحقيبة", "Luggage tags", 180, "بطاقتان من الجلد بحزام وإبزيم.", "A pair of leather tags with buckle straps."],
    ["black-toiletry-bag", "accessories", "حقيبة أدوات العناية", "Toiletry bag", 360, "حقيبة سوداء بخطّاف للتعليق.", "A black bag with a hanging hook."],
    ["insulated-sports-bottle", "accessories", "زجاجة ماء معدنية", "Water bottle", 340, "زجاجة بيضاء بغطاء أزرق ومقبض.", "A white bottle with a blue lid and handle."],
    ["passport-holder-wallet", "accessories", "حافظة جواز سفر", "Passport holder", 260, "جلد بني بخياطة ظاهرة.", "Tan leather with visible stitching.", { sold: 98 }],
    ["navy-zip-wallet", "wallets", "محفظة كحلية بسحّاب", "Navy zip wallet", 480, "محفظة جلد تُغلق بسحّاب كامل.", "A leather wallet that zips all round.", { sold: 94 }],
    ["orange-waist-pack", "hiking", "حقيبة خصر برتقالية", "Orange waist pack", 380, "حقيبة صغيرة بحزام أسود ومشبك.", "A small pack on a black belt with a clip.", { sold: 88 }],
    ["hydration-running-vest", "hiking", "سترة بزجاجتي ماء", "Vest with two flasks", 1100, "سترة خفيفة بجيبين لزجاجتين.", "A light vest with two flask pockets."],
    ["brown-leather-weekender", "travel-bags", "حقيبة سفر جلد بنية", "Brown leather weekender", 3400, "جلد بني بمقبضين وحزام للكتف.", "Brown leather with two handles and a shoulder strap."],
    ["foldable-travel-duffel", "travel-bags", "حقيبة كحلية قابلة للطي", "Foldable navy duffel", 690, "قماش خفيف يُطوى ويُحفظ.", "Light fabric that folds away."],
    ["canvas-tote-weekender", "travel-bags", "حقيبة قماش وجلد", "Canvas weekender", 1750, "قماش فاتح وقاعدة ومقابض من الجلد.", "Pale canvas with a leather base and handles.", { sold: 92 }],
    ["black-gym-duffel", "travel-bags", "حقيبة سوداء بحزام", "Black duffel", 840, "جيب جانبي وحزام كتف مبطّن.", "A side pocket and a padded shoulder strap."],
    ["white-crossbody-bag", "travel-bags", "حقيبة كتف بيضاء", "White crossbody", 780, "حقيبة صغيرة بسحّاب وحزام يُعدّل.", "A small zipped bag on an adjustable strap."],
    ["brown-bifold-wallet", "wallets", "محفظة جلد بنية", "Brown wallet", 420, "محفظة تُطوى بجيوب للبطاقات.", "A folding wallet with card slots.", { sold: 90 }],
    ["green-card-holder", "wallets", "حافظة بطاقات خضراء", "Green card holder", 240, "جلد أخضر وثلاثة جيوب.", "Green leather with three slots.", { sold: 86 }],
    ["tan-long-wallet", "wallets", "محفظة طويلة", "Long tan wallet", 520, "محفظة جلد طويلة بلون عسلي.", "A long wallet in tan leather.", { sold: 84 }],
  ],
});
