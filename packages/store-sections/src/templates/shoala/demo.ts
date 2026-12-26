/**
 * Shoala's demo restaurant and its own copy: burgers, pizza, fried chicken,
 * shawarma, Egyptian street food and drinks. Every line is about the menu;
 * nothing promises a delivery time, opening hours or an offer. Pictures:
 * `library-media/editions/shoala/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "shoala";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "hero.word": L("برجر", "BURGER"),
    "shelf.heading": L("ركن الدجاج المقرمش", "The crispy chicken corner"),
    "shelf.word": L("مقرمش", "CRISPY"),
    "shelf.image_alt": L("قطع دجاج مقلي مقرمش", "Crispy fried chicken pieces"),
    "turning.heading": L("بيتزا بعجينة هشّة", "Pizza with a light crust"),
    "turning.line": L("جبن موتزاريلا وصلصة طماطم وأطراف محمّرة.", "Mozzarella, tomato sauce and a golden edge."),
    "turning.button": L("كل أنواع البيتزا", "All pizzas"),
    "turning.image_alt": L("بيتزا بيبروني من أعلى", "A pepperoni pizza from above"),
    "cards.heading": L("يطلبها الجميع", "Everyone orders these"),
  },
  { "shelf.image": P("cut-chicken"), "turning.image": P("cut-pizza") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("برجر وبيتزا ودجاج مقرمش وشاورما", "Burgers, pizza, crispy chicken and shawarma")],
  hero: {
    title: L("برجر يملأ يدك", "Burgers worth both hands"),
    line: L("لحم مشوي وجبن ذائب وخبز طري، بالإضافة التي تختارها.", "Grilled beef, melted cheese and a soft bun, with the extras you choose."),
    cta: L("اطلب الآن", "Order now"),
    alt: L("برجر مزدوج بالجبن الذائب", "A double burger with melted cheese"),
  },
  categories: { title: L("ماذا تأكل اليوم؟", "What are you having?") },
  products: { primary: { title: L("قائمة الطعام", "The menu") } },
  newsletter: { title: L("أول من يعرف الطبق الجديد", "First to know the new dish"), line: L("رسالة عند إضافة طبق إلى القائمة.", "A message when a dish joins the menu.") },
  footer: { line: L("برجر وبيتزا ودجاج مقرمش وشاورما.", "Burgers, pizza, crispy chicken and shawarma.") },
  about: {
    title: L("مطبخ مفتوح على النار", "A kitchen built around the fire"),
    line: L("برجر وبيتزا ودجاج وشاورما.", "Burgers, pizza, chicken and shawarma."),
    text: L("نقدّم البرجر والبيتزا والدجاج المقرمش والشاورما وأكلات مصرية نحبها.\nتجد مكونات كل طبق في صفحته.", "We make burgers, pizza, crispy chicken, shawarma and the Egyptian street food we love.\nEach dish lists what is in it on its own page."),
    alt: L("قطع دجاج مقلي مقرمش", "Crispy fried chicken pieces"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن طبق أو عن طلبك.", "Ask us about a dish or your order.") },
  faq: {
    line: L("المكونات والطلب والتوصيل.", "Ingredients, ordering and delivery."),
    items: [{ question: L("أين أجد مكونات الطبق؟", "Where are a dish's ingredients?"), answer: L("افتح صفحة الطبق لتقرأ مكوناته قبل الطلب.", "Open the dish's page to read what is in it before you order.") }, ...ORDER_QUESTIONS],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("cut-chicken"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("شعلة", "Shoala"),
  description: L("برجر وبيتزا ودجاج مقرمش وشاورما.", "Burgers, pizza, crispy chicken and shawarma."),
  categories: [
    ["burgers", "برجر", "Burgers", "classic-beef-burger"],
    ["pizza", "بيتزا", "Pizza", "pepperoni-pizza"],
    ["chicken", "دجاج مقرمش", "Crispy chicken", "fried-chicken-bucket"],
    ["shawarma", "شاورما", "Shawarma", "chicken-shawarma-wrap"],
    ["egyptian", "أكلات مصرية وجانبية", "Egyptian classics and sides", "koshari-bowl"],
    ["drinks", "مشروبات", "Drinks", "cola-glass"],
  ],
  items: [
    ["beef-shawarma-plate", "shawarma", "طبق شاورما لحم", "Beef shawarma plate", 165, "شرائح لحم متبّلة في خبز محمّص مع بطاطس ومخلل.", "Spiced beef in toasted bread with fries and pickles."],
    ["koshari-bowl", "egyptian", "كشري بالدقة", "Koshari bowl", 60, "أرز ومكرونة وعدس وحمص وصلصة طماطم وبصل مقلي.", "Rice, pasta, lentils and chickpeas with tomato sauce and fried onion."],
    ["chicken-strips", "chicken", "أصابع دجاج مقرمشة", "Chicken strips", 120, "أصابع دجاج مقلية مع صوص للتغميس.", "Fried chicken strips with a dipping sauce."],
    ["hawawshi-baladi", "egyptian", "حواوشي بلدي", "Baladi hawawshi", 95, "لحم مفروم متبّل داخل خبز بلدي محمّر.", "Spiced minced beef baked inside baladi bread."],
    ["chicken-shawarma-wrap", "shawarma", "ساندويتش شاورما دجاج", "Chicken shawarma wrap", 85, "دجاج متبّل وثومية وخضار في خبز رقيق.", "Marinated chicken, garlic sauce and vegetables in thin bread."],
    ["mint-lemonade", "drinks", "ليمون بالنعناع", "Mint lemonade", 45, "ليمون ونعناع وثلج.", "Lemon, mint and ice."],
    ["margherita-pizza", "pizza", "بيتزا مارجريتا", "Margherita pizza", 140, "صلصة طماطم وموتزاريلا وريحان.", "Tomato sauce, mozzarella and basil."],
    ["fries-cone", "egyptian", "بطاطس مقلية", "French fries", 45, "بطاطس مقلية مقرمشة.", "Crisp golden fries."],
    ["double-smash-burger", "burgers", "برجر سماش مزدوج", "Double smash burger", 175, "قطعتا لحم وجبن شيدر في خبز بريوش.", "Two beef patties and cheddar in a brioche bun.", { featured: true, sold: 96 }],
    ["classic-beef-burger", "burgers", "برجر لحم كلاسيك", "Classic beef burger", 135, "لحم وجبن وخس وطماطم.", "Beef, cheese, lettuce and tomato."],
    ["spicy-chicken-sandwich", "burgers", "برجر دجاج مقرمش", "Crispy chicken burger", 130, "دجاج مقلي وخس ومخلل وصوص.", "Fried chicken, lettuce, pickles and sauce."],
    ["crispy-chicken-sandwich", "chicken", "ساندويتش دجاج بالجبن", "Chicken cheese sandwich", 140, "دجاج مقرمش وجبن وطماطم وخس.", "Crispy chicken, cheese, tomato and lettuce."],
    ["fried-chicken-bucket", "chicken", "دلو دجاج مقرمش", "Crispy chicken bucket", 290, "قطع دجاج مقلية بتتبيلة البيت.", "Fried chicken pieces in our house seasoning.", { sold: 90 }],
    ["pepperoni-pizza", "pizza", "بيتزا بيبروني", "Pepperoni pizza", 165, "بيبروني بقري وموتزاريلا وصلصة طماطم.", "Beef pepperoni, mozzarella and tomato sauce.", { sold: 84 }],
    ["ful-taameya-sandwiches", "egyptian", "ساندويتش فول وطعمية", "Ful and taameya sandwiches", 40, "فول وطعمية وسلطة في خبز بلدي.", "Ful, taameya and salad in baladi bread.", { sold: 72 }],
    ["family-box", "burgers", "علبة العائلة", "Family box", 520, "برجر ودجاج مقرمش وبطاطس في علبة واحدة.", "Burgers, crispy chicken and fries in one box."],
    ["chicken-wings", "chicken", "أجنحة دجاج باربكيو", "Barbecue wings", 150, "أجنحة دجاج بصوص الباربكيو.", "Chicken wings in barbecue sauce."],
    ["cheese-fries", "egyptian", "بطاطس بالجبن", "Cheese fries", 70, "بطاطس مقلية بجبن شيدر ذائب.", "Fries under melted cheddar."],
    ["onion-rings", "egyptian", "حلقات بصل", "Onion rings", 60, "حلقات بصل مقلية مقرمشة.", "Crisp fried onion rings."],
    ["cola-glass", "drinks", "كولا مثلّجة", "Iced cola", 30, "كوب كولا مع ثلج.", "A glass of cola with ice."],
    ["chocolate-milkshake", "drinks", "ميلك شيك شوكولاتة", "Chocolate milkshake", 75, "حليب وآيس كريم وشوكولاتة.", "Milk, ice cream and chocolate."],
  ],
});
