/**
 * Ghafwa's demo shop for newborns and its own copy: feeding, changing, bath,
 * cots and blankets, clothes, strollers and plush toys. Every line names a
 * thing; no sleep, safety, health or age claim, and no promise about wrapping
 * or delivery. Pictures: `library-media/editions/ghafwa/`
 * (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "ghafwa";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "day.heading": L("من الصباح إلى الليل", "Morning to night"),
    "clothes.heading": L("ملابس صغيرة جدًا", "Very small clothes"),
    "clothes.button": L("كل الملابس", "All clothes"),
    "products.button": L("كل المنتجات", "All products"),
    "products.image_alt": L("طاولة تغيير خشبية عليها مناشف مطوية ومفرش أزرق", "A wooden changing table with folded towels and a blue mat"),
    "stroller.heading": L("عربة ومقعد", "Stroller and seat"),
    "stroller.button": L("كل المنتجات", "All products"),
    "plush.heading": L("آذان طويلة", "Long ears"),
    "plush.button": L("كل الدمى", "All plush toys"),
    "plush.image_alt": L("أرنب محشو كريمي بأذنين طويلتين ممدّد على بطنه", "A cream plush bunny with long ears lying on its front"),
    "newsletter.image_alt": L("سرير أطفال خشبي فوقه دوّارة بأقمار ونجوم أمام جدار أزرق", "A wooden crib under a mobile of moons and stars, by a blue wall"),
  },
  {
    "hero.hang_1": P("cut-cardigan"),
    "hero.hang_2": P("cut-booties"),
    "hero.hang_3": P("cut-bonnet"),
    "hero.hang_4": P("cut-pacifier"),
    "hero.hang_5": P("cut-bear"),
    "products.image": P("scene-tile-2"),
    "plush.image": P("cut-bunny"),
    "newsletter.image": P("scene-hero-wide"),
  },
);

export const CONTENT: LookDefaults = {
  announcement: [L("أقمطة ومناشف وزجاجات وملابس وعربات للمواليد", "Swaddles, towels, bottles, clothes and strollers for newborns")],
  hero: {
    title: L("قطن وصوف وقمر", "Cotton, wool and a moon"),
    line: L("ملابس وأقمطة ومناشف وزجاجات للمواليد.", "Clothes, swaddles, towels and bottles for newborns."),
    cta: L("تسوّق للمولود", "Shop for baby"),
    alt: L("وسادة على شكل هلال برتقالي معه غيمة بيضاء", "A cushion shaped like an apricot crescent moon with a white cloud"),
  },
  categories: { title: L("اختر غيمة", "Pick a cloud") },
  products: { primary: { title: L("قائمة المولود", "The newborn list") } },
  newsletter: { title: L("رسالة من القمر", "A note from the moon"), line: L("تصل عند إضافة قطعة جديدة.", "It arrives when a new piece does.") },
  footer: { line: L("أقمطة ومناشف وزجاجات وملابس وعربات للمواليد.", "Swaddles, towels, bottles, clothes and strollers for newborns.") },
  about: {
    title: L("أشياء صغيرة وناعمة", "Small, soft things"),
    line: L("أقمطة ومناشف وملابس وعربات.", "Swaddles, towels, clothes and strollers."),
    text: L(
      "هنا ما يحتاجه المولود من الزجاجات والأقمطة والمناشف إلى السرير والعربة.\nالملابس من القطن والموسلين والصوف المحبوك، وتجد الخامة والمقاس في صفحة كل قطعة.",
      "Here is what a newborn needs, from bottles, swaddles and towels to the crib and the stroller.\nClothes come in cotton, muslin and knitted wool, with the fabric and size on each page.",
    ),
    alt: L("عربة أطفال بجوار رفوف عليها أقمطة ومناشف مطوية", "A stroller beside shelves of folded swaddles and towels"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن مقاس أو خامة أو عن طلبك.", "Ask us about a size, a fabric or your order.") },
  faq: {
    line: L("المقاسات والخامات والطلب.", "Sizes, fabrics and ordering."),
    items: [
      {
        question: L("أين أجد المقاس والخامة؟", "Where do I find the size and fabric?"),
        answer: L("تجدهما في وصف القطعة على صفحتها، وإن لم يكونا فيه فاسألنا من صفحة التواصل.", "They are in the description on each product page. If they are missing, ask us from the contact page."),
      },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-moon") }, story: P("scene-story"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("غفوة", "Ghafwa"),
  description: L("أقمطة ومناشف وزجاجات وملابس وعربات للمواليد.", "Swaddles, towels, bottles, clothes and strollers for newborns."),
  categories: [
    ["feeding", "الرضاعة والطعام", "Feeding", "silicone-bib-and-bowl"],
    ["changing", "التغيير", "Changing", "sage-muslin-squares"],
    ["bath", "الاستحمام", "Bath time", "hooded-baby-towel"],
    ["cots", "الأسرّة والأغطية", "Cribs and blankets", "ripple-blanket"],
    ["clothes", "الملابس", "Clothes", "lilac-knit-jumper-set"],
    ["strollers", "العربات والمقاعد", "Strollers and seats", "sand-stroller"],
    ["plush", "الدمى", "Plush toys", "grey-plush-elephant"],
  ],
  items: [
    // The newest eight are the newborn list: none of them is in the day line, which shows the first three of four categories.
    ["lilac-newborn-gift-set", "clothes", "طقم مولود ليلكي", "Lilac newborn set", 720, "أفرول وقبعة وقماط بلون واحد.", "A sleepsuit, a bonnet and a swaddle in one colour."],
    ["sand-stroller", "strollers", "عربة أطفال بيج", "Sand stroller", 6800, "عربة بيج بمظلة وسلة سفلية.", "A sand stroller with a hood and a basket underneath."],
    ["crochet-bunny", "plush", "أرنب كروشيه", "Crochet bunny", 260, "أرنب أبيض من الخيط القطني.", "A white bunny in cotton yarn."],
    ["sage-newborn-gift-set", "clothes", "طقم مولود أخضر", "Sage newborn set", 740, "قطعتا لباس داخلي وحذاء وقماط.", "Two bodysuits, booties and a swaddle."],
    ["infant-car-seat", "strollers", "مقعد سيارة للمواليد", "Infant car seat", 3900, "مقعد رمادي بمقبض وأحزمة.", "A grey seat with a handle and straps."],
    ["moon-cushion", "plush", "وسادة القمر", "Moon cushion", 290, "وسادة على شكل هلال معه غيمة.", "A crescent-shaped cushion with a cloud."],
    ["grey-soft-booties", "clothes", "حذاء قماشي رمادي", "Grey soft shoes", 230, "حذاء قماشي بشريط لاصق.", "Fabric shoes with a hook-and-loop strap."],
    ["crochet-elephant", "plush", "فيل كروشيه", "Crochet elephant", 280, "فيل رمادي من الخيط القطني.", "A grey elephant in cotton yarn."],
    ["wooden-baby-crib", "cots", "سرير خشبي أبيض", "White wooden crib", 4900, "سرير خشبي أبيض بأعمدة وجوانب مستديرة.", "A white wooden crib with bars and rounded ends."],
    ["glass-baby-bottle", "feeding", "زجاجة رضاعة", "Glass bottle", 260, "زجاجة شفافة بغطاء أخضر.", "A clear glass bottle with a green top."],
    ["hooded-baby-towel", "bath", "منشفة بقلنسوة", "Hooded towel", 340, "منشفة قطنية زرقاء بقلنسوة في الزاوية.", "A blue cotton towel with a hood in one corner."],
    ["sage-muslin-squares", "changing", "ثلاث قطع موسلين", "Three muslin squares", 210, "ثلاثة مربعات خضراء من الموسلين.", "Three green muslin squares."],
    ["muslin-swaddle-set", "cots", "ثلاثة أقمطة موسلين", "Three muslin swaddles", 480, "ثلاثة أقمطة بيج وأخضر وأزرق.", "Three swaddles in sand, sage and blue."],
    ["oat-knit-booties", "clothes", "حذاء محبوك", "Knitted booties", 180, "حذاء بيج محبوك بحافة مطوية.", "Oat knitted booties with a turned cuff."],
    ["diaper-pack-plain", "changing", "عبوة حفاضات", "Pack of diapers", 290, "عبوة حفاضات للمواليد.", "A pack of newborn diapers."],
    ["silicone-pacifier-pair", "feeding", "لهّايتان", "Two pacifiers", 160, "لهّايتان من السيليكون، خضراء وبيج.", "Two silicone pacifiers, one sage and one sand."],
    ["silicone-bib-and-bowl", "feeding", "مريلة ووعاء وملعقة", "Bib, bowl and spoon", 320, "طقم سيليكون أخضر بجيب في المريلة.", "A green silicone set; the bib has a pocket."],
    ["three-bottles", "feeding", "ثلاث زجاجات رضاعة", "Three bottles", 450, "ثلاث زجاجات شفافة بأغطية بيضاء.", "Three clear bottles with white tops."],
    ["diaper-changing-bag", "changing", "حقيبة تغيير", "Changing bag", 1250, "حقيبة ظهر خضراء بجيوب جانبية.", "A green backpack with side pockets."],
    ["baby-wipes-pack", "changing", "مناديل مبللة", "Wipes", 75, "عبوة مناديل بغطاء يُفتح ويُغلق.", "A pack of wipes with a lid that closes."],
    ["baby-lotion", "bath", "لوشن بمضخة", "Lotion with a pump", 190, "عبوة صفراء بمضخة.", "A yellow bottle with a pump."],
    ["white-muslin-swaddle", "bath", "غطاء موسلين أبيض", "White muslin wrap", 230, "قطعة موسلين بيضاء بحواف مستديرة.", "A white muslin cloth with round corners."],
    ["ripple-blanket", "cots", "بطانية بأمواج", "Wave blanket", 690, "بطانية كروشيه بخطوط زرقاء وصفراء.", "A crochet blanket in blue and yellow waves."],
    ["baby-blanket", "cots", "بطانية كروشيه خضراء", "Green crochet blanket", 620, "بطانية كروشيه بحافة متموجة.", "A crochet blanket with a scalloped edge."],
    ["lilac-swaddle-blanket", "cots", "قماط ليلكي", "Lilac swaddle", 240, "قماط موسلين بلون ليلكي.", "A muslin swaddle in lilac."],
    ["honey-knit-cardigan-bonnet", "clothes", "كنزة وقبعة عسليتان", "Honey cardigan and bonnet", 520, "كنزة محبوكة بأزرار مع قبعة تُربط.", "A knitted cardigan with buttons and a bonnet that ties."],
    ["lilac-footed-sleepsuit", "clothes", "أفرول ليلكي", "Lilac sleepsuit", 340, "أفرول قطني بكبسات وقدمين مغلقتين.", "A cotton sleepsuit with snaps and feet."],
    ["sage-long-sleeve-bodysuit", "clothes", "لباس داخلي قطني أخضر", "Sage bodysuit", 220, "قطعة واحدة بأكمام طويلة.", "A long-sleeved cotton bodysuit."],
    ["oat-knit-cardigan-set", "clothes", "طقم محبوك بيج", "Oat knitted set", 640, "كنزة بأزرار وبنطلون محبوكان.", "A buttoned cardigan with knitted pants."],
    ["lilac-knit-jumper-set", "clothes", "طقم محبوك ليلكي", "Lilac knitted set", 590, "كنزة وبنطلون محبوكان بلون ليلكي.", "A knitted sweater and pants in lilac."],
    ["oat-button-romper", "clothes", "أفرول قصير موسلين", "Muslin romper", 310, "أفرول بأكمام قصيرة وأزرار خشبية.", "A short romper with wooden buttons."],
    ["grey-side-snap-bodysuit", "clothes", "لباس داخلي قطني رمادي", "Grey wrap bodysuit", 210, "قطعة واحدة بكبسات جانبية.", "A bodysuit with snaps down the side."],
    ["white-striped-sleepsuit", "clothes", "أفرول مخطط", "Striped sleepsuit", 330, "أفرول أبيض بخطوط ليلكية.", "A white sleepsuit with lilac stripes."],
    ["grey-plush-elephant", "plush", "فيل محشو", "Plush elephant", 380, "فيل رمادي بأذنين ورديتين.", "A grey elephant with pink ears."],
    ["crochet-bear", "plush", "دبّ كروشيه", "Crochet bear", 270, "دبّ بربطة عنق عسلية.", "A bear with a honey bow tie."],
  ],
});
