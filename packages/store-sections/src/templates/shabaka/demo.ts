/**
 * Shabaka's demo shop and its own copy: phones, tablets, headphones, watches,
 * charging and cases. Every line names the devices; no brand, no invented
 * specification, no offer. Pictures: `library-media/editions/shabaka/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "shabaka";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "lineup.heading": L("هواتف على خط واحد", "Phones, lined up"),
    "lineup.button": L("كل الهواتف", "All phones"),
    "parts.heading": L("صوت بلا أسلاك", "Sound without wires"),
    "parts.button": L("كل السماعات", "All headphones"),
    "parts.image_alt": L("سماعتان كحليتان فوق علبة الشحن المفتوحة", "Two navy earbuds above their open charging case"),
    "views.heading": L("شاشة أكبر للعمل والرسم", "Bigger screens for work and drawing"),
    "views.button": L("كل الأجهزة اللوحية", "All tablets"),
    "compare.heading": L("ساعة بجانب ساعة", "Watch by watch"),
    "compare.button": L("كل الساعات", "All watches"),
    "focus.heading": L("الأكثر طلبًا", "Best sellers"),
    "newsletter.image_alt": L("هاتفان على مكتب أزرق، من الأمام ومن الخلف", "Two phones on a blue desk, front and back"),
  },
  { "parts.image": P("cut-buds"), "newsletter.image": P("scene-phones") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("هواتف وأجهزة لوحية وسماعات وساعات وشواحن", "Phones, tablets, headphones, watches and chargers")],
  hero: {
    title: L("الهاتف بكل أبعاده", "The phone from every side"),
    line: L("شاشات كبيرة، وتصاميم قابلة للطي، وألوان تختار بينها.", "Large screens, folding designs and colours to choose from."),
    cta: L("تسوّق الهواتف", "Shop phones"),
    alt: L("هاتفان أزرقان، أحدهما من الخلف والآخر بشاشة مضيئة", "Two blue phones, one from the back and one with a glowing screen"),
  },
  categories: { title: L("كل الأجهزة", "Every device") },
  products: { primary: { title: L("كل الأجهزة", "Every device") } },
  newsletter: { title: L("جهاز جديد وصل", "A new device is in"), line: L("رسالة عند إضافة هاتف أو جهاز جديد.", "A message when a new phone or device is added.") },
  footer: { line: L("هواتف وأجهزة لوحية وسماعات وساعات وشواحن.", "Phones, tablets, headphones, watches and chargers.") },
  about: {
    title: L("هواتف وكل ما يتصل بها", "Phones and all that connects"),
    line: L("من الهاتف إلى الكابل.", "From the phone to the cable."),
    text: L(
      "نبيع الهواتف والأجهزة اللوحية والسماعات والساعات الذكية والشواحن والأغطية.\nلكل جهاز صفحة فيها وصفه وسعره.",
      "We sell phones, tablets, headphones, smart watches, chargers and cases.\nEvery device has a page with its description and price.",
    ),
    alt: L("هاتف على منضدة في متجر أجهزة", "A phone on a table in a device shop"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن جهاز أو عن طلبك.", "Ask us about a device or your order.") },
  faq: {
    line: L("التوافق والملحقات والطلب.", "Compatibility, accessories and ordering."),
    items: [
      { question: L("كيف أعرف أن الغطاء يناسب هاتفي؟", "How do I know a case fits my phone?"), answer: L("راجع طراز الهاتف في وصف الغطاء، أو اسألنا واذكر طراز هاتفك.", "Check the phone model in the case's description, or ask us with your model.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-shop"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("شبكة", "Shabaka"),
  description: L("هواتف وأجهزة لوحية وسماعات وساعات وشواحن.", "Phones, tablets, headphones, watches and chargers."),
  categories: [
    ["phones", "هواتف", "Phones", "folding-phone"],
    ["tablets", "أجهزة لوحية", "Tablets", "kids-tablet"],
    ["audio", "سماعات", "Headphones", "black-headphones"],
    ["watches", "ساعات", "Watches", "square-watch"],
    ["charging", "شحن", "Charging", "wall-charger"],
    ["cases", "ملحقات", "Accessories", "silicone-case"],
  ],
  items: [
    ["flip-phone", "phones", "هاتف قابل للطي طوليًا", "Flip phone", 24500, "هاتف بنفسجي يُطوى إلى نصفين.", "A lilac phone that folds in half."],
    ["blue-headphones", "audio", "سماعة رأس زرقاء", "Blue headphones", 890, "سماعة خفيفة بوسائد دائرية.", "Light headphones with round cushions."],
    ["sport-watch", "watches", "ساعة رياضية بيضاء", "White sport watch", 2150, "ساعة ذكية بسوار مثقّب.", "A smart watch with a perforated strap."],
    ["tablet-keyboard", "tablets", "جهاز لوحي بلوحة مفاتيح", "Tablet with keyboard", 18700, "جهاز لوحي بغطاء كحلي ولوحة مفاتيح.", "A tablet with a navy keyboard cover."],
    ["braided-cable", "charging", "كابل USB-C مجدول", "Braided USB-C cable", 240, "كابل نحاسي اللون بطرفي USB-C.", "A copper-coloured cable with USB-C at both ends.", { sold: 24 }],
    ["violet-phone", "phones", "هاتف بنفسجي بثلاث كاميرات", "Violet triple-camera phone", 32900, "هاتف بإطار معدني وثلاث كاميرات.", "A metal-framed phone with three cameras.", { sold: 21 }],
    ["silver-phone", "phones", "هاتف فضي", "Silver phone", 27800, "هاتف فضي بكاميرا دائرية.", "A silver phone with a round camera."],
    ["green-phone", "phones", "هاتف أخضر", "Green phone", 7600, "هاتف أخضر هادئ بكاميرتين.", "A soft green phone with two cameras."],
    ["rugged-phone", "phones", "هاتف متين", "Rugged phone", 11200, "هاتف بحواف مطاطية سوداء وبرتقالية.", "A phone with black and orange rubber edges."],
    ["compact-phone", "phones", "هاتف أبيض صغير", "Compact white phone", 5400, "هاتف أبيض بحجم صغير.", "A small white phone."],
    ["glossy-blue-phone", "phones", "هاتف أزرق لامع بكاميرتين", "Glossy blue phone, two cameras", 21900, "هاتف أزرق لامع بشاشة كبيرة وكاميرتين.", "A glossy blue phone with a large screen and two cameras.", { featured: true }],
    ["blue-phone", "phones", "هاتف أزرق غير لامع", "Matte blue phone", 13900, "هاتف أزرق غير لامع بكاميرتين.", "A matte blue phone with two cameras.", { featured: true }],
    ["folding-phone", "phones", "هاتف بشاشة قابلة للطي", "Folding-screen phone", 48500, "هاتف أسود يُفتح ككتاب.", "A black phone that opens like a book."],
    ["kids-tablet", "tablets", "جهاز لوحي للأطفال", "Kids' tablet", 4300, "جهاز لوحي بإطار أخضر ومقبض.", "A tablet in a green frame with a handle."],
    ["tablet-stylus", "tablets", "جهاز لوحي مع قلم", "Tablet with pen", 15900, "جهاز لوحي فضي ومعه قلم للرسم.", "A silver tablet with a drawing pen."],
    ["grey-tablet", "tablets", "جهاز لوحي رمادي", "Grey tablet", 9800, "جهاز لوحي بحواف نحيفة.", "A tablet with thin edges."],
    ["stylus-pen", "tablets", "قلم رقمي", "Digital pen", 1350, "قلم أبيض للكتابة والرسم على الشاشة.", "A white pen for writing and drawing on screen."],
    ["white-earbuds", "audio", "سماعات أذن بيضاء", "White earbuds", 1450, "سماعات لاسلكية مع علبة شحن.", "Wireless earbuds with a charging case.", { sold: 30 }],
    ["black-headphones", "audio", "سماعة رأس سوداء", "Black headphones", 2350, "سماعة لاسلكية بوسائد كبيرة.", "Wireless headphones with large cushions."],
    ["sport-earbuds", "audio", "سماعات رياضية", "Sport earbuds", 1180, "سماعات لاسلكية بخطّاف يثبت على الأذن.", "Wireless earbuds with ear hooks."],
    ["neckband", "audio", "سماعة بطوق للرقبة", "Neckband earphones", 720, "سماعة لاسلكية بطوق مرن.", "Wireless earphones on a flexible neckband."],
    ["folding-headphones", "audio", "سماعة رأس قابلة للطي", "Folding headphones", 990, "سماعة بيضاء تُطوى إلى الداخل.", "White headphones that fold inwards."],
    ["metal-watch", "watches", "ساعة بسوار معدني", "Steel-strap watch", 4600, "ساعة ذكية دائرية بسوار معدني.", "A round smart watch with a steel strap."],
    ["square-watch", "watches", "ساعة مربعة بسوار قماش", "Square fabric-strap watch", 3200, "ساعة ذكية مربعة بسوار رمادي.", "A square smart watch with a grey strap.", { sold: 26 }],
    ["round-watch", "watches", "ساعة دائرية بنفسجية", "Lilac round watch", 2900, "ساعة ذكية بسوار بنفسجي.", "A smart watch with a lilac strap."],
    ["power-bank", "charging", "بطارية متنقلة بكابل", "Power bank with cable", 1290, "بطارية رمادية بكابل مدمج.", "A grey power bank with a built-in cable.", { sold: 29 }],
    ["wall-charger", "charging", "شاحن حائط USB-C", "USB-C wall charger", 420, "شاحن أبيض بمنفذ USB-C.", "A white charger with a USB-C port.", { sold: 28 }],
    ["charging-stand", "charging", "حامل شحن لاسلكي", "Wireless charging stand", 850, "حامل يشحن الهاتف وهو قائم.", "A stand that charges the phone upright."],
    ["three-device-stand", "charging", "قاعدة شحن لثلاثة أجهزة", "Three-device charging stand", 1750, "قاعدة للهاتف والساعة والسماعات.", "A stand for a phone, a watch and earbuds.", { sold: 25 }],
    ["charging-pad", "charging", "قرص شحن لاسلكي", "Wireless charging pad", 560, "قرص شحن بكابل USB-C.", "A charging pad with a USB-C cable."],
    ["silicone-case", "cases", "غطاء سيليكون بنفسجي", "Lilac silicone case", 280, "غطاء سيليكون بفتحة للكاميرا.", "A silicone case with a camera opening.", { sold: 27 }],
    ["clear-case", "cases", "غطاء شفاف", "Clear case", 190, "غطاء شفاف بزوايا سميكة.", "A clear case with thick corners."],
    ["magnetic-case", "cases", "غطاء بحلقة مغناطيسية", "Magnetic-ring case", 340, "غطاء وردي نصف شفاف بحلقة بيضاء.", "A pink frosted case with a white ring."],
    ["flip-case", "cases", "غطاء لهاتف قابل للطي", "Flip phone case", 310, "غطاء أصفر من قطعتين.", "A yellow case in two pieces."],
    ["desk-stand", "cases", "حامل هاتف للمكتب", "Desk phone stand", 390, "حامل معدني قابل للضبط.", "An adjustable metal stand.", { sold: 23 }],
    ["ring-holder", "cases", "حلقة تثبيت للهاتف", "Phone ring holder", 130, "حلقة معدنية تُلصق خلف الهاتف.", "A metal ring that sticks to the back of a phone."],
  ],
});
