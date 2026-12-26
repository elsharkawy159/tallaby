/**
 * Nabda's demo shop and its own copy: running shoes, high tops, everyday
 * sneakers, slip-ons, football shoes and leather. Every line names the shoe,
 * its material or its sole; no brand, no health claim, no offer. Pictures:
 * `library-media/editions/nabda/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "nabda";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "hero.heading_end": L("ونعل سميك", "thick sole"),
    "runners.heading": L("أحذية للجري", "Made to run"),
    "runners.button": L("كل أحذية الجري", "All running shoes"),
    "lid.heading": L("رقبة عالية ورباط طويل", "High tops, long laces"),
    "lid.button": L("تصفّح الرقبة العالية", "All high tops"),
    "labels.heading": L("الأكثر طلبًا", "Best sellers"),
    "labels.image_alt": L("حذاء رياضي أبيض وكحلي بنعل سميك على حجر أمام حائط أحمر", "A white and navy chunky sneaker on a stone block by a red wall"),
    "newsletter.image_alt": L("عروة حمراء على كعب حذاء رياضي", "A red pull tab on the heel of a sneaker"),
  },
  { "labels.image": P("scene-chunky"), "newsletter.image": P("scene-heel") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("أحذية جري ورقبة عالية وسهلة اللبس", "Running shoes, high tops and slip-ons")],
  hero: {
    title: L("نسيج خفيف", "Light knit,"),
    line: L("أحذية جري ويومية ورقبة عالية، بألوان ومقاسات تختار بينها.", "Running, everyday and high-top sneakers in colours and sizes to choose from."),
    cta: L("تسوّق الأحذية", "Shop sneakers"),
    alt: L("حذاء رياضي أبيض بنعل أخضر فاتح وكعب أحمر", "An off-white knit sneaker with a mint sole and a red heel"),
  },
  categories: { title: L("اختر نوع الحذاء", "Pick your pair") },
  products: { primary: { title: L("جديد في علبته", "Fresh in the box") } },
  newsletter: { title: L("علبة جديدة على الرف", "A new box on the shelf"), line: L("رسالة عند وصول حذاء جديد.", "A message when a new pair lands.") },
  footer: { line: L("أحذية جري ويومية ورقبة عالية وسهلة اللبس وكرة قدم.", "Running, everyday, high-top, slip-on and football shoes.") },
  about: {
    title: L("جدار كامل من الأحذية", "A whole wall of sneakers"),
    line: L("من حذاء الجري إلى الجلد اليومي.", "From running shoes to everyday leather."),
    text: L(
      "نبيع أحذية الجري والأحذية اليومية وذات الرقبة العالية وسهلة اللبس وأحذية كرة القدم.\nلكل حذاء صفحة فيها خامته ولونه وسعره.",
      "We sell running shoes, everyday sneakers, high tops, slip-ons and football shoes.\nEvery pair has a page with its material, colour and price.",
    ),
    alt: L("متجر أحذية رياضية فيه رفوف وعلب أحذية", "A sneaker shop with shelves and shoe boxes"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن مقاس أو عن طلبك.", "Ask us about a size or your order.") },
  faq: {
    line: L("المقاسات والخامات والطلب.", "Sizes, materials and ordering."),
    items: [
      { question: L("كيف أختار مقاسي؟", "How do I choose my size?"), answer: L("قارن بمقاس حذاء تلبسه الآن، أو اسألنا قبل الطلب.", "Compare with the size of a pair you wear now, or ask us before you order.") },
      { question: L("مم صُنع الحذاء؟", "What is the shoe made of?"), answer: L("تجد خامة كل حذاء في وصفه.", "Each shoe's material is in its description.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-shop"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("نبضة", "Nabda"),
  description: L("أحذية جري ويومية ورقبة عالية وسهلة اللبس وكرة قدم.", "Running, everyday, high-top, slip-on and football shoes."),
  categories: [
    ["running", "جري", "Running", "navy-orange-runner"],
    ["high-tops", "رقبة عالية", "High tops", "black-canvas-high-top"],
    ["everyday", "كل يوم", "Everyday", "olive-canvas-low-top"],
    ["slip-ons", "سهلة اللبس", "Slip-ons", "black-checker-slip-on"],
    ["football", "كرة قدم", "Football", "indoor-futsal-shoes"],
    ["leather", "جلد وشامواه", "Leather", "brown-chelsea-boots"],
  ],
  items: [
    ["white-green-heel-low-top", "everyday", "حذاء أبيض بكعب أخضر", "Green-heel sneaker", 1450, "حذاء جلدي أبيض بقطعة خضراء عند الكعب.", "A white leather sneaker with a green heel patch."],
    ["navy-orange-runner", "running", "حذاء جري كحلي وبرتقالي", "Navy and orange runner", 2250, "نسيج شبكي كحلي ونعل أبيض بأطراف برتقالية.", "Navy mesh with a white sole and orange edges.", { sold: 40 }],
    ["black-checker-slip-on", "slip-ons", "حذاء مربعات سهل اللبس", "Checker slip-on", 890, "قماش بمربعات سوداء وبيضاء دون رباط.", "Black and white checked canvas with no laces.", { sold: 39 }],
    ["brown-leather-high-top", "high-tops", "حذاء جلدي برقبة عالية", "Leather high top", 2450, "جلد بني ورباط طويل ونعل فاتح.", "Brown leather, long laces and a pale sole."],
    ["white-pink-runner", "running", "حذاء جري أبيض ووردي", "White and pink runner", 1980, "نسيج أبيض بخطوط وردية ونعل سميك.", "White mesh with pink lines and a thick sole."],
    ["olive-canvas-low-top", "everyday", "حذاء قماش زيتي", "Olive canvas sneaker", 790, "قماش زيتي ومقدمة مطاطية بيضاء.", "Olive canvas with a white rubber toe.", { sold: 34 }],
    ["indoor-futsal-shoes", "football", "حذاء كرة قدم للصالات", "Indoor football shoes", 1320, "حذاء كحلي بنعل مطاطي مسطح.", "Navy shoes with a flat gum sole."],
    ["cream-suede-low-top", "everyday", "حذاء شامواه كريمي", "Cream suede sneaker", 1690, "شامواه كريمي ونعل بلون العسل.", "Cream suede on a honey-coloured sole.", { sold: 37 }],
    ["navy-canvas-slip-on", "slip-ons", "حذاء كحلي سهل اللبس", "Navy slip-on", 750, "قماش كحلي وجوانب مطاطية.", "Navy canvas with stretch sides."],
    ["tan-desert-boots", "leather", "بوت شامواه بني فاتح", "Tan suede boots", 2100, "شامواه بني فاتح برباط قصير.", "Tan suede with a short lace."],
    ["grey-knit-runner", "running", "حذاء جري رمادي", "Grey knit runner", 1750, "نسيج رمادي ونعل أبيض مرن.", "Grey knit on a white flexible sole."],
    ["mint-sole-runner", "running", "حذاء جري بنعل أخضر", "Mint-sole runner", 2120, "نسيج فاتح ونعل أخضر سميك وكعب أحمر.", "Pale knit on a thick mint sole, with a red heel.", { featured: true, sold: 32 }],
    ["white-cushioned-running-shoe", "running", "حذاء جري أبيض", "White runner", 2120, "نسيج أبيض ونعل سميك.", "White mesh on a thick sole.", { sold: 30 }],
    ["blue-road-running-shoe", "running", "حذاء جري أزرق", "Blue road runner", 2390, "نسيج أزرق بلون واحد ونعل أبيض.", "One-colour blue mesh on a white sole.", { featured: true, sold: 38 }],
    ["grey-trail-running-shoe", "running", "حذاء للطرق الوعرة", "Trail runner", 2680, "حذاء رمادي بنعل برتقالي بارز النقشة.", "A grey shoe with a deep-cut orange sole.", { featured: true }],
    ["black-mesh-runner", "running", "حذاء جري أسود", "Black runner", 1590, "نسيج شبكي أسود ونعل أبيض.", "Black mesh on a white sole.", { sold: 33 }],
    ["black-canvas-high-top", "high-tops", "حذاء قماش أسود برقبة", "Black canvas high top", 980, "قماش أسود ورباط أسود ونعل مطاطي أبيض.", "Black canvas, black laces and a white rubber sole.", { featured: true, sold: 36 }],
    ["white-canvas-high-top", "high-tops", "حذاء قماش أبيض برقبة", "White canvas high top", 980, "قماش أبيض وفتحات رباط معدنية.", "White canvas with metal eyelets."],
    ["grey-suede-high-top", "high-tops", "حذاء شامواه رمادي برقبة", "Grey suede high top", 1890, "شامواه رمادي ونعل أبيض.", "Grey suede on a white sole."],
    ["dark-brown-lace-up-boots", "high-tops", "بوت جلدي برباط", "Lace-up leather boots", 3150, "جلد بني داكن ونعل سميك.", "Dark brown leather on a thick sole."],
    ["white-chunky-sneaker", "everyday", "حذاء أبيض بنعل عريض", "White chunky sneaker", 2050, "حذاء أبيض بنعل عالٍ متعرّج.", "A white sneaker on a tall, stepped sole.", { sold: 35 }],
    ["white-leather-low-top", "everyday", "حذاء جلدي أبيض", "White leather sneaker", 1390, "جلد أبيض بتصميم بسيط.", "White leather in a plain cut."],
    ["beige-canvas-low-top", "everyday", "حذاء قماش بيج", "Beige canvas sneaker", 760, "قماش بيج ورباط كريمي.", "Beige canvas with cream laces."],
    ["black-leather-slides-men", "slip-ons", "خف جلدي أسود", "Black leather slides", 640, "حزام جلدي عريض ونعل سميك.", "A wide leather strap on a thick sole."],
    ["tan-driving-moccasins", "slip-ons", "موكاسان شامواه", "Suede moccasins", 1280, "شامواه بني فاتح ورباط من الجلد.", "Tan suede with a leather bow."],
    ["white-turf-boots", "football", "حذاء كرة قدم أبيض", "White turf boots", 1480, "حذاء للنجيل الصناعي بنتوءات قصيرة.", "Short studs for artificial grass."],
    ["black-firm-ground-boots", "football", "حذاء كرة قدم أسود", "Black football boots", 1720, "حذاء أسود بنتوءات بيضاء للنجيل الطبيعي.", "Black boots with white studs for natural grass."],
    ["brown-chelsea-boots", "leather", "بوت شامواه بني", "Brown suede boots", 2540, "شامواه بني وجوانب مطاطية.", "Brown suede with stretch sides."],
    ["navy-boat-shoes", "leather", "حذاء جلدي كحلي", "Navy boat shoes", 1650, "جلد كحلي وخياطة ظاهرة ورباط جلدي.", "Navy leather with visible stitching and a leather lace."],
  ],
});
