/**
 * Sikka's demo shop and its own copy: phone mounts and chargers, interior,
 * roadside tools, car care and lights. Every line names products and what
 * they are for; no offer, no promise. Pictures: `library-media/editions/sikka/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "sikka";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "windscreen.heading": L("ثبّت هاتفك واشحنه", "Mount it, charge it"),
    "windscreen.button": L("كل الحوامل والشواحن", "All mounts and chargers"),
    "windscreen.image_alt": L("حامل هاتف على فتحة التكييف وشاحن سيارة", "A phone mount on an air vent and a car charger"),
    "sides.title_1": L("من الداخل", "Inside"),
    "sides.title_2": L("من الخارج", "Outside"),
    "sides.image_1_alt": L("مقاعد سيارة بأغطية سوداء", "Car seats with black covers"),
    "sides.image_2_alt": L("غطاء محرك أزرق عليه قطرات ماء وأدوات غسيل", "A blue bonnet with water drops and washing gear"),
    "emergency.heading": L("عدّة الطوارئ", "Roadside kit"),
    "emergency.button": L("كل أدوات الطريق", "All roadside gear"),
    "parking.heading": L("محجوز للأكثر طلبًا", "Reserved for best sellers"),
    "newsletter.image_alt": L("مصباح سيارة أمامي مضاء", "A lit car headlight"),
  },
  { "windscreen.image": P("scene-mount"), "sides.image_1": P("scene-seats"), "sides.image_2": P("scene-bonnet"), "newsletter.image": P("scene-headlight") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("حوامل وشواحن ومستلزمات وأدوات طوارئ وعناية بالسيارة", "Mounts, chargers, interior, roadside tools and car care")],
  hero: {
    title: L("جهّز سيارتك للطريق", "Ready for the road"),
    line: L("كاميرات وإضاءة ومنافخ إطارات.", "Cameras, lights and tyre inflators."),
    cta: L("تسوّق الآن", "Shop now"),
    alt: L("سيارة سوداء بمصابيح أمامية مضاءة", "A black car with its headlights on"),
  },
  categories: { title: L("اختر مسارك", "Pick your lane") },
  products: { primary: { title: L("محطات على الطريق", "Stops on the road") } },
  newsletter: { title: L("جديد لسيارتك", "New for your car"), line: L("رسالة عند إضافة منتج جديد لسيارتك.", "A message when something new for your car is added.") },
  footer: { line: L("حوامل وشواحن ومستلزمات المقصورة وأدوات طوارئ وعناية بالسيارة.", "Mounts, chargers, interior, roadside tools and car care.") },
  about: {
    title: L("من الزجاج إلى الصندوق", "From windscreen to boot"),
    line: L("ملحقات للسيارة من الداخل والخارج.", "Accessories for the inside and the outside of the car."),
    text: L(
      "نبيع حوامل الهواتف والشواحن ومستلزمات المقصورة والإضاءة وأدوات الطوارئ ومستلزمات غسيل السيارة.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell phone mounts, chargers, interior accessories, lights, roadside tools and car wash supplies.\nEach product has a page with its description and price.",
    ),
    alt: L("متجر ملحقات سيارات فيه أرفف ومنضدة عرض", "A car accessories shop with shelves and a counter"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("المقاسات والتوافق والطلب.", "Sizes, fit and ordering."),
    items: [
      { question: L("كيف أعرف أن المنتج يناسب سيارتي؟", "How do I know it fits my car?"), answer: L("راجع وصف المنتج ومقاساته، أو اسألنا واذكر نوع سيارتك وسنة صنعها.", "Check the product's description and sizes, or ask us with your car's model and year.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-shop"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("سكة", "Sikka"),
  description: L("ملحقات السيارة والعناية بها.", "Car accessories and car care."),
  categories: [
    ["phone", "هاتف وشحن", "Phone gear", "phone-holder"],
    ["interior", "داخل السيارة", "Interior", "floor-mats"],
    ["safety", "أمان وطوارئ", "Roadside", "jump-starter"],
    ["care", "عناية وتنظيف", "Car care", "microfibre-towels"],
    ["lighting", "إضاءة", "Lighting", "led-bulbs"],
  ],
  items: [
    ["infant-car-seat", "interior", "مقعد سيارة للرضّع", "Infant car seat", 3450, "مقعد رمادي بمقبض حمل وحزام.", "A grey seat with a carry handle and a harness."],
    ["microfibre-towels", "care", "مناشف مايكروفايبر", "Microfibre towels", 175, "ثلاث مناشف أحمر ورمادي وأسود.", "Three towels in red, grey and black.", { sold: 23 }],
    ["work-light", "lighting", "كشاف عمل LED", "LED work light", 690, "كشاف بحامل معدني يقف على الأرض.", "A work light on a metal floor stand."],
    ["steering-cover", "interior", "غطاء عجلة القيادة", "Steering wheel cover", 240, "غطاء أسود بخياطة حمراء.", "A black cover with red stitching."],
    ["lantern", "lighting", "فانوس LED محمول", "LED lantern", 360, "فانوس بمقبض للطريق والرحلات.", "A lantern with a handle for road trips."],
    ["jump-starter", "safety", "مشغّل بطارية متنقل", "Jump starter", 2200, "جهاز بمشبكين أحمر وأسود لتشغيل البطارية.", "A battery starter with red and black clamps.", { sold: 29 }],
    ["phone-holder", "phone", "حامل هاتف بذراع", "Phone holder with arm", 280, "حامل بقاعدة شفط وذراع قابلة للضبط.", "A suction-base holder with an adjustable arm."],
    ["dash-camera", "safety", "كاميرا سيارة", "Dash camera", 1650, "كاميرا بشاشة وقاعدة شفط.", "A camera with a screen and a suction mount.", { featured: true }],
    ["led-bulbs", "lighting", "مصابيح LED أمامية", "LED headlight bulbs", 780, "زوج مصابيح LED للإضاءة الأمامية.", "A pair of LED bulbs for headlights.", { featured: true, sold: 26 }],
    ["tyre-inflator", "safety", "منفاخ إطارات", "Tyre inflator", 1150, "منفاخ محمول بشاشة وخرطوم.", "A portable inflator with a screen and a hose.", { featured: true, sold: 28 }],
    ["tool-box", "safety", "صندوق عدّة", "Tool box", 420, "صندوق أسود بمقبض وقفل أصفر.", "A black box with a yellow handle and latch."],
    ["car-charger", "phone", "شاحن سيارة بمنفذين", "Two-port car charger", 190, "منفذ USB-A ومنفذ USB-C.", "One USB-A port and one USB-C port.", { sold: 21 }],
    ["magnetic-mount", "phone", "حامل هاتف مغناطيسي", "Magnetic phone mount", 450, "حامل يُثبّت على فتحة التكييف.", "A mount that clips to the air vent.", { sold: 27 }],
    ["coiled-charger", "phone", "شاحن بسلك لولبي", "Coiled-cable charger", 230, "شاحن سيارة بسلك لولبي USB-C.", "A car charger with a coiled USB-C cable."],
    ["power-bank", "phone", "بطارية متنقلة", "Power bank", 890, "بطارية سوداء بثلاثة منافذ.", "A black power bank with three ports."],
    ["three-way-cable", "phone", "كابل بثلاثة أطراف", "Three-way cable", 160, "كابل واحد بثلاثة أطراف شحن.", "One cable with three charging tips."],
    ["usb-c-cable", "phone", "كابل USB-C مجدول", "Braided USB-C cable", 140, "كابل مجدول بطرفي USB-C.", "A braided cable with USB-C at both ends."],
    ["seat-cushion", "interior", "وسادة مقعد", "Seat cushion", 380, "وسادة سوداء بقماش شبكي.", "A black cushion in mesh fabric."],
    ["floor-mats", "interior", "دوّاسات أرضية", "Floor mats", 950, "طقم أربع دوّاسات من المطاط.", "A set of four rubber mats.", { sold: 30 }],
    ["boot-organiser", "interior", "منظّم صندوق السيارة", "Boot organiser", 520, "منظّم قماش بثلاثة أقسام وجيوب.", "A fabric organiser with three sections and pockets.", { sold: 25 }],
    ["key-holder", "interior", "حافظة مفاتيح جلد", "Leather key case", 260, "حافظة سوداء بحلقة معدنية.", "A black case with a metal clip."],
    ["wrench", "safety", "مفتاح قابل للضبط", "Adjustable wrench", 210, "مفتاح معدني بفك متحرك.", "A metal wrench with a moving jaw."],
    ["multi-tool", "safety", "أداة متعددة الاستخدام", "Folding multi-tool", 390, "كمّاشة قابلة للطي بعدة أدوات.", "Folding pliers with several tools."],
    ["screwdriver-set", "safety", "طقم مفكات", "Screwdriver set", 330, "ستة مفكات على حامل.", "Six screwdrivers on a stand."],
    ["car-shampoo", "care", "شامبو سيارات", "Car shampoo", 145, "شامبو أزرق في زجاجة شفافة.", "Blue shampoo in a clear bottle.", { sold: 24 }],
    ["wash-sponges", "care", "إسفنج تنظيف", "Cleaning sponges", 85, "أربع قطع إسفنج بوجهين.", "Four two-sided sponges.", { sold: 22 }],
    ["washer-fluid", "care", "سائل غسيل الزجاج", "Screen wash", 120, "سائل لخزان مساحات الزجاج.", "Liquid for the wiper tank."],
    ["interior-cleaner", "care", "بخاخ تنظيف المقصورة", "Interior cleaner", 130, "بخاخ للأسطح الداخلية.", "A spray for the surfaces inside the car."],
    ["air-freshener", "care", "معطّر سيارة", "Car freshener", 95, "بخاخ معطّر لمقصورة السيارة.", "A scented spray for the car's cabin."],
  ],
});
