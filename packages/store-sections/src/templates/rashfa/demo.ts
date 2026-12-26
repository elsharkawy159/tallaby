/**
 * Rashfa's demo juice bar and its own copy: bottled juices, mixes, Egyptian
 * drinks and shakes. Every line is about the drinks; no health claim, no
 * promise about freshness or delivery. Pictures: `library-media/editions/rashfa/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "rashfa";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "duo.heading": L("كثيفة وباردة", "Thick and cold"),
    "duo.button": L("كل المخفوقات", "All shakes"),
    "tall.heading": L("الأكثر طلبًا", "Most ordered"),
  },
  { "hero.fruit_1": P("cut-orange"), "hero.fruit_2": P("cut-strawberry"), "hero.fruit_3": P("cut-kiwi") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("عصائر وكوكتيلات ومشروبات مصرية ومخفوقات", "Juices, mixes, Egyptian drinks and shakes")],
  hero: {
    title: L("فاكهة في زجاجة", "Fruit in a bottle"),
    line: L("برتقال وفراولة وكيوي ومانجو، اختر لونك المفضل.", "Orange, strawberry, kiwi and mango. Pick your colour."),
    cta: L("اختر عصيرك", "Choose your juice"),
    alt: L("ثلاث زجاجات عصير برتقال وفراولة وكيوي", "Three bottles of orange, strawberry and kiwi juice"),
  },
  categories: { title: L("بماذا ترتوي؟", "What will it be?") },
  products: { primary: { title: L("جدار النكهات", "The flavour wall") } },
  newsletter: { title: L("نكهة الموسم القادم", "Next season's flavour"), line: L("رسالة عند وصول نكهة جديدة.", "A message when a new flavour arrives.") },
  footer: { line: L("عصائر ومشروبات باردة ومخفوقات.", "Juices, cold drinks and shakes.") },
  about: {
    title: L("نحب الفاكهة سائلة", "We like our fruit liquid"),
    line: L("عصائر ومشروبات ومخفوقات.", "Juices, drinks and shakes."),
    text: L("نقدّم عصائر الفاكهة والكوكتيلات والمشروبات المصرية والمخفوقات.\nتجد مكونات كل مشروب وحجمه في صفحته.", "We make fruit juices, mixes, Egyptian drinks and shakes.\nEach drink lists its ingredients and its size on its own page."),
    alt: L("مانجو مقطعة مكعبات", "A mango cut into cubes"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن مشروب أو عن طلبك.", "Ask us about a drink or your order.") },
  faq: {
    line: L("المكونات والأحجام والطلب.", "Ingredients, sizes and ordering."),
    items: [{ question: L("أين أجد مكونات المشروب؟", "Where are a drink's ingredients?"), answer: L("افتح صفحة المشروب لتقرأ مكوناته وحجمه.", "Open the drink's page to read its ingredients and size.") }, ...ORDER_QUESTIONS],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("cut-mango"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("رشفة", "Rashfa"),
  description: L("عصائر ومشروبات باردة ومخفوقات.", "Juices, cold drinks and shakes."),
  categories: [
    ["juices", "عصائر", "Juices", "orange-juice"],
    ["mixes", "كوكتيلات", "Mixes", "watermelon-juice"],
    ["arabic", "مشروبات مصرية", "Egyptian drinks", "iced-hibiscus"],
    ["shakes", "مخفوقات", "Shakes", "avocado-shake"],
  ],
  items: [
    ["mango-juice", "juices", "مانجو", "Mango", 65, "عصير مانجو كثيف في زجاجة.", "Thick mango juice in a bottle."],
    ["strawberry-juice", "juices", "فراولة", "Strawberry", 60, "عصير فراولة في زجاجة.", "Strawberry juice in a bottle."],
    ["kiwi-juice", "mixes", "كيوي وتفاح", "Kiwi and apple", 70, "كيوي وتفاح أخضر.", "Kiwi and green apple."],
    ["orange-juice", "juices", "برتقال", "Orange", 50, "عصير برتقال في زجاجة.", "Orange juice in a bottle.", { featured: true }],
    ["watermelon-juice", "mixes", "بطيخ ونعناع", "Watermelon and mint", 55, "بطيخ وأوراق نعناع.", "Watermelon and mint leaves."],
    ["banana-date-shake", "shakes", "موز وتمر", "Banana and date", 75, "موز وتمر وحليب.", "Banana, dates and milk."],
    ["avocado-shake", "shakes", "أفوكادو بالعسل", "Avocado and honey", 90, "أفوكادو وحليب وعسل.", "Avocado, milk and honey."],
    ["pistachio-shake", "shakes", "فستق", "Pistachio", 95, "حليب وآيس كريم وفستق مجروش.", "Milk, ice cream and crushed pistachio."],
    ["oreo-shake", "shakes", "بسكويت الكاكاو", "Cocoa cookie", 90, "حليب وآيس كريم وبسكويت كاكاو.", "Milk, ice cream and cocoa cookies."],
    ["chocolate-milkshake", "shakes", "شوكولاتة", "Chocolate", 80, "حليب وآيس كريم وشوكولاتة.", "Milk, ice cream and chocolate."],
    ["guava-juice", "juices", "جوافة", "Guava", 55, "عصير جوافة في زجاجة.", "Guava juice in a bottle.", { sold: 40 }],
    ["pomegranate-juice", "juices", "رمان", "Pomegranate", 75, "عصير رمان في زجاجة.", "Pomegranate juice in a bottle.", { sold: 92 }],
    ["lemon-mint", "mixes", "ليمون ونعناع", "Lemon and mint", 45, "ليمون ونعناع.", "Lemon and mint.", { sold: 88 }],
    ["iced-hibiscus", "arabic", "كركديه مثلّج", "Iced hibiscus", 40, "كركديه مع ثلج.", "Hibiscus over ice.", { sold: 85 }],
    ["tamarind-drink", "arabic", "تمر هندي", "Tamarind", 40, "تمر هندي مع ثلج.", "Tamarind over ice.", { sold: 80 }],
    ["sugarcane-juice", "arabic", "عصير قصب", "Sugarcane", 35, "عصير قصب السكر في كوب.", "Sugarcane juice in a glass."],
    ["coconut-water", "juices", "ماء جوز الهند", "Coconut water", 85, "ماء جوز الهند في زجاجة.", "Coconut water in a bottle."],
    ["mint-lemonade", "arabic", "ليموناضة بالنعناع", "Mint lemonade", 45, "ليمون ونعناع وثلج.", "Lemon, mint and ice."],
  ],
});
