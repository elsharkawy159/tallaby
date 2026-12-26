/**
 * Sharbat's demo sweet shop and its own copy: kunafa, baklava, kahk, sweets
 * served warm, boxes, dates and nuts. Lines name the sweet and what is in it;
 * nothing about freshness, awards or delivery. The demo store's name,
 * «شربات», stays out of the copy. Pictures: `library-media/editions/sharbat/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "sharbat";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "scales.heading": L("على كفّة الميزان", "On the scales"),
    "pyramid.heading": L("هرم البقلاوة", "The baklava pyramid"),
    "pyramid.button": L("كل البقلاوة", "All baklava"),
    "pyramid.image_alt": L("هرم من قطع البقلاوة بالفستق يقطر منها العسل", "A pyramid of pistachio baklava dripping with syrup"),
    "boxes.heading": L("افتح العلبة", "Open the box"),
    "boxes.button": L("كل العلب", "All boxes"),
  },
  { "pyramid.image": P("cut-baklava"), "newsletter.image": P("scene-copper") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("كنافة وبقلاوة وكحك وزلابية وعلب حلويات", "Kunafa, baklava, kahk, zalabia and sweet boxes")],
  hero: {
    title: L("صينية كنافة كاملة", "A whole tray of kunafa"),
    line: L("خيوط ذهبية وجبن ذائب ونجمة من الفستق.", "Golden strands, melted cheese and a star of pistachio."),
    cta: L("اختر صينيتك", "Choose your tray"),
    alt: L("صينية كنافة نحاسية بالجبن والفستق من أعلى", "A copper tray of cheese and pistachio kunafa from above"),
  },
  categories: { title: L("اختر حلواك", "Pick your sweet") },
  products: { primary: { title: L("أطباق الحلويات", "Trays and plates") } },
  newsletter: { title: L("صينية جديدة على الرخام", "A new tray on the marble"), line: L("رسالة عند إضافة صنف جديد.", "A message when a new sweet is added.") },
  footer: { line: L("كنافة وبسبوسة وبقلاوة وكحك وزلابية وتمور ومكسّرات.", "Kunafa, basbousa, baklava, kahk, zalabia, dates and nuts.") },
  about: {
    title: L("صوانٍ نحاسية وعسل", "Copper trays and honey"),
    line: L("حلويات شرقية بالصينية والقطعة والعلبة.", "Middle Eastern sweets by the tray, the piece and the box."),
    text: L(
      "نقدّم الحلويات الشرقية: الكنافة والبسبوسة والبقلاوة والكحك والزلابية، ومعها التمور والمكسّرات.\nتجد مكونات كل صنف ووزنه في صفحته.",
      "We sell Middle Eastern sweets: kunafa, basbousa, baklava, kahk and zalabia, with dates and nuts beside them.\nEach sweet lists its ingredients and weight on its own page.",
    ),
    alt: L("صينية بسبوسة نحاسية بالفستق", "A copper tray of basbousa with pistachio"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن صنف أو عن طلبك.", "Ask us about a sweet or your order.") },
  faq: {
    line: L("المكونات والأوزان والطلب.", "Ingredients, weights and ordering."),
    items: [
      { question: L("ما مكونات كل صنف؟", "What is in each sweet?"), answer: L("افتح صفحة الصنف لتقرأ مكوناته قبل الطلب.", "Open the sweet's page to read its ingredients before you order.") },
      { question: L("هل السعر للقطعة أم للوزن؟", "Is the price per piece or by weight?"), answer: L("الوزن أو العدد مكتوب في وصف كل صنف.", "The weight or the count is written in each description.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-basbousa"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("شربات", "Sharbat"),
  description: L("حلويات شرقية بالصينية والقطعة والعلبة.", "Middle Eastern sweets by the tray, the piece and the box."),
  categories: [
    ["kunafa", "كنافة وبسبوسة", "Kunafa and basbousa", "konafa-nabulsi"],
    ["baklava", "بقلاوة وجلاش", "Baklava", "pistachio-baklava"],
    ["biscuits", "كحك وبسكويت", "Kahk and biscuits", "eid-kahk-sugar"],
    ["warm", "زلابية وفطير", "Zalabia and feteer", "zalabia-luqmat-el-qadi"],
    ["boxes", "علب الحلويات", "Sweet boxes", "petit-four-mix"],
    ["nuts", "تمور ومكسّرات", "Dates and nuts", "siwi-dates"],
  ],
  items: [
    ["konafa-nabulsi", "kunafa", "كنافة نابلسية بالجبن", "Nabulsi cheese kunafa", 340, "كنافة محمّرة محشوة بالجبن، على وجهها فستق.", "Golden kunafa filled with cheese, topped with pistachio.", { featured: true }],
    ["pistachio-baklava", "baklava", "بقلاوة بالفستق", "Pistachio baklava", 520, "رقائق رفيعة محشوة بالفستق. السعر للكيلو.", "Thin pastry layers filled with pistachio. Priced per kilo."],
    ["meshabek-spirals", "warm", "مشبك", "Meshabek", 130, "عجينة مقلية على شكل لوالب مغموسة في العسل. السعر للكيلو.", "Fried batter spirals dipped in syrup. Priced per kilo."],
    ["basbousa-tray", "kunafa", "بسبوسة باللوز", "Almond basbousa", 240, "سميد وسمن، وحبة لوز على كل قطعة. صينية كاملة.", "Semolina and ghee, an almond on every piece. A full tray."],
    ["zalabia-luqmat-el-qadi", "warm", "لقمة القاضي", "Luqmat el qadi", 95, "كرات عجين مقلية ومغموسة في العسل. نصف كيلو.", "Fried dough balls dipped in syrup. Half a kilo."],
    ["konafa-with-mango", "kunafa", "كنافة بالمانجو", "Mango kunafa", 380, "كنافة وكريمة ومكعبات مانجو وفستق.", "Kunafa, cream, mango cubes and pistachio."],
    ["om-ali-dish", "warm", "أم علي بالمكسّرات", "Om ali with nuts", 160, "رقائق وحليب وكريمة ولوز وفستق، في طاجن فخار.", "Pastry, milk, cream, almonds and pistachio in a clay dish."],
    ["ghorayeba-biscuits", "biscuits", "غريّبة بالفستق", "Pistachio ghorayeba", 220, "بسكويت بالسمن عليه حبة فستق. السعر للكيلو.", "Ghee shortbread with a pistachio on top. Priced per kilo."],
    ["eid-kahk-sugar", "biscuits", "كحك بالسكر", "Sugar-dusted kahk", 260, "كحك محشو ومغطى بالسكر الناعم. السعر للكيلو.", "Filled kahk dusted with icing sugar. Priced per kilo.", { sold: 99 }],
    ["roasted-cashews", "nuts", "كاجو محمّص", "Roasted cashews", 560, "كاجو كامل محمّص. السعر للكيلو.", "Whole roasted cashews. Priced per kilo.", { sold: 98 }],
    ["raw-almonds", "nuts", "لوز نيّئ", "Raw almonds", 480, "لوز كامل بقشرته الرفيعة. السعر للكيلو.", "Whole almonds in their skins. Priced per kilo.", { sold: 90 }],
    ["date-qurs", "biscuits", "معمول بالعجوة", "Date maamoul", 210, "بسكويت منقوش محشو بالعجوة. السعر للكيلو.", "Patterned biscuits filled with date paste. Priced per kilo.", { sold: 88 }],
    ["dried-apricots", "nuts", "مشمش مجفف", "Dried apricots", 320, "مشمش كامل منزوع النواة. السعر للكيلو.", "Whole pitted apricots. Priced per kilo.", { sold: 86 }],
    ["siwi-dates", "nuts", "تمر سيوي", "Siwi dates", 140, "تمر بني لامع. السعر للكيلو.", "Glossy brown dates. Priced per kilo.", { sold: 84 }],
    ["hazelnuts-roasted", "nuts", "بندق محمّص", "Roasted hazelnuts", 540, "بندق كامل محمّص. السعر للكيلو.", "Whole roasted hazelnuts. Priced per kilo.", { sold: 82 }],
    ["sesame-ring-biscuits", "biscuits", "بسكويت بالسمسم", "Sesame rings", 150, "حلقات بسكويت مغطاة بالسمسم. السعر للكيلو.", "Biscuit rings covered in sesame. Priced per kilo.", { sold: 80 }],
    ["dried-figs-raisins", "nuts", "تين وزبيب", "Figs and raisins", 280, "تين مجفف وزبيب ذهبي. السعر للكيلو.", "Dried figs and golden raisins. Priced per kilo.", { sold: 78 }],
    ["ajwa-dates", "nuts", "تمر عجوة", "Ajwa dates", 620, "تمر داكن بقوام طري. السعر للكيلو.", "Dark, soft dates. Priced per kilo.", { sold: 76 }],
    ["cashew-baklava-fingers", "baklava", "أصابع بالكاجو", "Cashew fingers", 460, "أصابع رقائق محشوة بالكاجو، في علبة.", "Pastry fingers filled with cashew, in a box."],
    ["goulash-with-nuts", "baklava", "جلاش بالمكسّرات", "Nut filo slice", 75, "طبقات جلاش محشوة بالمكسّرات. السعر للقطعة.", "Layers of filo filled with nuts. Priced per piece."],
    ["petit-four-mix", "boxes", "علبة بيتي فور", "Petit four box", 290, "بيتي فور بالشوكولاتة والمربى والفستق.", "Petit fours with chocolate, jam and pistachio."],
    ["stuffed-dates-almond", "boxes", "تمر محشو باللوز", "Almond-stuffed dates", 270, "تمر محشو بلوز كامل، في علبة.", "Dates stuffed with whole almonds, in a box."],
    ["ramadan-yameesh-box", "boxes", "علبة تمور ومكسّرات", "Dates and nuts box", 390, "تمر ومكسّرات وزبيب ومشمش في أربعة أقسام.", "Dates, nuts, raisins and apricots in four compartments."],
    ["truffles-box", "boxes", "علبة ترافل", "Truffle box", 310, "ست عشرة قطعة ترافل بالكاكاو.", "Sixteen cocoa-dusted truffles."],
    ["feteer-meshaltet", "warm", "فطير مشلتت", "Feteer meshaltet", 120, "طبقات عجين بالسمن. فطيرة كاملة.", "Layers of dough with ghee. One whole feteer."],
    ["sweet-feteer-plate", "warm", "فطير بالسكر", "Sugar feteer", 135, "فطير محمّر مغطى بالسكر الناعم.", "Golden feteer dusted with icing sugar."],
    ["almond-cookie", "biscuits", "بسكويت باللوز", "Almond cookies", 180, "بسكويت مقرمش بشرائح اللوز.", "Crisp cookies with sliced almonds."],
    ["chocolate-dates", "nuts", "تمر بالشوكولاتة", "Chocolate dates", 330, "تمر مغطى بالشوكولاتة والفستق.", "Dates coated in chocolate and pistachio."],
    ["mixed-nuts-jar", "nuts", "برطمان مكسّرات وتمر", "Nut and date jar", 350, "جوز وكاجو ولوز وفستق وتمر.", "Walnuts, cashews, almonds, pistachios and dates."],
    ["halawa-tahiniya-tub", "nuts", "حلاوة طحينية", "Tahini halawa", 90, "حلاوة طحينية سادة.", "Plain tahini halawa."],
    ["clover-honey-jar", "nuts", "عسل برسيم", "Clover honey", 190, "عسل نحل في برطمان زجاجي.", "Bee honey in a glass jar."],
  ],
});
