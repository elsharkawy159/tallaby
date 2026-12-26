/**
 * Bakkal's demo supermarket and its own copy: fruit and vegetables, dairy,
 * pantry, bakery, drinks and cleaning. Every line names goods on the shelf;
 * no offer, no promise about freshness or delivery. Pictures:
 * `library-media/editions/bakkal/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "bakkal";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy({
  "fresh.heading": L("خضار وفاكهة بالكيلو", "Fruit and veg by the kilo"),
  "fresh.button": L("كل الخضار والفاكهة", "All fruit and veg"),
});

export const CONTENT: LookDefaults = {
  announcement: [L("خضار وألبان وبقالة ومخبوزات ومشروبات ومنظفات", "Fruit and veg, dairy, pantry, bakery, drinks and cleaning")],
  hero: {
    title: L("خبز وبيض وحليب", "Bread, eggs, milk"),
    line: L("وكل ما في قائمة مشترياتك، من الأرز إلى سائل الأطباق.", "And the rest of your list, from rice to dish soap."),
    cta: L("ابدأ التسوق", "Start shopping"),
    alt: L("كيس بقالة ورقي فيه خبز وخضار وموز وبيض وحليب", "A paper grocery bag with bread, vegetables, bananas, eggs and milk"),
  },
  categories: { title: L("من الخضار إلى المنظفات", "From tomatoes to dish soap") },
  products: { primary: { title: L("لا تنسَ هذه", "Don't forget these") } },
  newsletter: { title: L("وصل صنف جديد", "New on the shelf"), line: L("رسالة عند إضافة أصناف جديدة إلى الرفوف.", "A message when new goods reach the shelves.") },
  footer: { line: L("بقالة وخضار وألبان ومخبوزات ومنظفات.", "Groceries, fruit and veg, dairy, bakery and cleaning.") },
  about: {
    title: L("رفوف فيها كل البقالة", "Shelves full of groceries"),
    line: L("خضار وألبان وبقالة ومخبوزات ومنظفات.", "Fruit and veg, dairy, pantry, bakery and cleaning."),
    text: L(
      "نبيع الخضار والفاكهة والألبان والأرز والزيوت والمخبوزات والمشروبات والمنظفات.\nلكل صنف صفحة فيها وصفه وسعره.",
      "We sell fruit and vegetables, dairy, rice, oils, bakery, drinks and cleaning goods.\nEach item has a page with its description and price.",
    ),
    alt: L("صناديق خشبية فيها طماطم ومانجو وخضار ورقية", "Wooden crates of tomatoes, mangoes and leafy greens"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن صنف أو عن طلبك.", "Ask us about an item or your order.") },
  faq: {
    line: L("الأصناف والأسعار والطلب.", "Items, prices and ordering."),
    items: [
      { question: L("كيف أجد صنفًا بعينه؟", "How do I find one item?"), answer: L("اكتب اسمه في البحث، أو افتح قسمه من أعلى الصفحة.", "Type its name in the search, or open its department at the top of the page.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-stall"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("بقّال", "Bakkal"),
  description: L("بقالة وخضار وألبان ومخبوزات ومنظفات.", "Groceries, fruit and veg, dairy, bakery and cleaning."),
  categories: [
    ["fresh", "خضار وفاكهة", "Fruit and veg", "green-bell-peppers"],
    ["dairy", "ألبان وبيض", "Dairy and eggs", "milk-bottle-plain"],
    ["pantry", "بقالة", "Pantry", "pasta-penne-bag"],
    ["bakery", "مخبوزات", "Bakery", "butter-croissants"],
    ["drinks", "مشروبات", "Drinks", "water-bottles"],
    ["cleaning", "منظفات", "Cleaning", "kitchen-sponges"],
  ],
  items: [
    ["loose-black-tea-tin", "drinks", "شاي أسود", "Black tea", 70, "شاي أسود سائب في علبة معدنية.", "Loose black tea in a tin."],
    ["kitchen-rolls", "cleaning", "مناديل مطبخ", "Kitchen rolls", 65, "عبوة لفات مناديل للمطبخ.", "A pack of kitchen paper rolls."],
    ["water-bottles", "drinks", "مياه معبأة", "Bottled water", 45, "عبوة زجاجات مياه.", "A pack of water bottles."],
    ["dish-soap", "cleaning", "سائل أطباق", "Dish soap", 40, "سائل لغسل الأطباق.", "Liquid soap for dishes."],
    ["instant-coffee-jar", "drinks", "قهوة سريعة", "Instant coffee", 145, "قهوة سريعة الذوبان في برطمان.", "Instant coffee in a jar."],
    ["kitchen-sponges", "cleaning", "إسفنج مطبخ", "Kitchen sponges", 25, "إسفنج بوجه خشن للأطباق.", "Sponges with a scouring side."],
    ["dried-hibiscus-karkade", "drinks", "كركديه مجفف", "Dried hibiscus", 60, "أزهار كركديه مجففة.", "Dried hibiscus flowers."],
    ["lemon-floor-cleaner", "cleaning", "منظف أرضيات", "Floor cleaner", 75, "منظف أرضيات سائل.", "Liquid floor cleaner."],
    ["laundry-detergent-bottle", "cleaning", "منظف ملابس", "Laundry liquid", 160, "منظف سائل للغسالة.", "Liquid detergent for the washing machine."],
    ["halawa-tahiniya-tub", "pantry", "حلاوة طحينية", "Tahini halawa", 85, "حلاوة طحينية في علبة.", "Tahini halawa in a tub."],
    ["sunflower-oil-bottle", "pantry", "زيت عباد الشمس", "Sunflower oil", 95, "زيت عباد الشمس للطبخ والقلي.", "Sunflower oil for cooking and frying."],
    ["egyptian-rice-bag", "pantry", "أرز مصري", "Egyptian rice", 38, "أرز مصري قصير الحبة.", "Short-grain Egyptian rice."],
    ["pasta-penne-bag", "pantry", "مكرونة", "Penne pasta", 28, "مكرونة قلم.", "Penne pasta."],
    ["tahini-jar", "pantry", "طحينة", "Tahini", 80, "طحينة سمسم في برطمان.", "Sesame tahini in a jar."],
    ["brown-lentils-bag", "pantry", "عدس بني", "Brown lentils", 55, "عدس بني بقشره.", "Whole brown lentils."],
    ["black-honey-jar", "pantry", "عسل أسود", "Cane molasses", 60, "عسل أسود من قصب السكر.", "Molasses made from sugar cane."],
    ["white-sugar-bag", "pantry", "سكر أبيض", "White sugar", 35, "سكر أبيض ناعم.", "Fine white sugar."],
    ["milk-bottle-plain", "dairy", "حليب", "Milk", 42, "حليب في زجاجة.", "Milk in a glass bottle."],
    ["brown-eggs", "dairy", "بيض بني", "Brown eggs", 90, "بيض بني في علبة كرتون.", "Brown eggs in a carton.", { featured: true }],
    ["roumy-cheese-wedge", "dairy", "جبن رومي", "Roumy cheese", 130, "قطعة جبن رومي قديم.", "A wedge of aged roumy cheese."],
    ["plain-yoghurt", "dairy", "زبادي", "Yoghurt", 12, "زبادي سادة.", "Plain yoghurt."],
    ["white-cheese-block", "dairy", "جبن أبيض", "White cheese", 75, "جبن أبيض بالقطعة.", "White cheese in a block."],
    ["baladi-bread", "bakery", "خبز بلدي", "Baladi bread", 20, "أرغفة خبز بلدي بالردة.", "Wholemeal baladi loaves."],
    ["fino-bread-rolls", "bakery", "خبز فينو", "Fino rolls", 24, "أصابع خبز فينو طرية.", "Soft fino bread rolls."],
    ["butter-croissants", "bakery", "كرواسون", "Croissants", 65, "كرواسون بالزبدة.", "Butter croissants."],
    ["sesame-ring-biscuits", "bakery", "كعك بالسمسم", "Sesame rings", 48, "كعك مقرمش مغطى بالسمسم.", "Crisp rings covered in sesame."],
    ["boksomat-rusks", "bakery", "بقسماط", "Rusks", 30, "أصابع بقسماط في كيس.", "Crisp rusks in a bag."],
    ["egyptian-mangoes", "fresh", "مانجو", "Mangoes", 85, "مانجو ناضجة.", "Ripe mangoes."],
    ["ripe-bananas", "fresh", "موز", "Bananas", 32, "موز أصفر.", "Yellow bananas."],
    ["red-tomatoes", "fresh", "طماطم", "Tomatoes", 18, "طماطم حمراء على العنقود.", "Red tomatoes on the vine.", { featured: true }],
    ["navel-oranges", "fresh", "برتقال", "Oranges", 22, "برتقال أبو سرة.", "Navel oranges."],
    ["baladi-cucumbers", "fresh", "خيار", "Cucumbers", 16, "خيار بلدي.", "Baladi cucumbers."],
    ["fresh-guavas", "fresh", "جوافة", "Guavas", 40, "جوافة بلب وردي.", "Guavas with pink flesh."],
    ["green-bell-peppers", "fresh", "فلفل أخضر", "Green peppers", 26, "فلفل رومي أخضر.", "Green bell peppers."],
    ["fresh-mint-bunch", "fresh", "نعناع", "Mint", 8, "حزمة نعناع أخضر.", "A bunch of green mint."],
  ],
});
