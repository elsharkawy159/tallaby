/**
 * Dukkan's demo store and its own copy: eight unrelated categories, from
 * electronics to stationery. Lines name what is sold and promise nothing.
 * Pictures: `library-media/editions/dukkan/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "dukkan";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy({
  "hero.search": L("ابحث عن منتج", "Find a product"),
  "chart.heading": L("الأكثر طلبًا", "Best sellers"),
  "rooms.heading": L("تحت سقف واحد", "Under one roof"),
});

export const CONTENT: LookDefaults = {
  announcement: [L("إلكترونيات وأزياء ومنزل ومطبخ وعناية وألعاب وحقائب", "Electronics, fashion, home, kitchen, beauty, toys and bags")],
  hero: {
    title: L("كل شيء في سلة", "Everything in one basket"),
    line: L("سماعة وقميص ومقلاة ولعبة، من متجر واحد.", "Headphones, a shirt, a pan and a toy, from one store."),
    cta: L("كل المنتجات", "All products"),
    alt: L("سلة تسوق صفراء فيها مصباح ومقلاة ودبدوب وسماعة وحذاء وقميص", "A yellow shopping basket with a lamp, a pan, a teddy bear, headphones, a shoe and a shirt"),
  },
  categories: { title: L("إلى أي قسم؟", "Which way?") },
  products: { primary: { title: L("من كل رف", "Off every shelf") } },
  newsletter: { title: L("تذكرة إلى الجديد", "A ticket to what's new"), line: L("رسالة عند إضافة منتجات جديدة إلى الأقسام.", "A message when new products join the categories.") },
  footer: { line: L("إلكترونيات وأزياء ومستلزمات منزل ومطبخ وعناية وألعاب وقرطاسية.", "Electronics, fashion, home and kitchen goods, beauty, toys and stationery.") },
  about: {
    title: L("أقسام كثيرة في متجر", "Many categories, one store"),
    line: L("من السماعات إلى أقلام التلوين.", "From headphones to colouring pencils."),
    text: L(
      "نبيع الإلكترونيات والأزياء ومستلزمات المنزل والمطبخ والعناية والألعاب والحقائب والقرطاسية.\nلكل منتج صفحة فيها صوره ووصفه وسعره.",
      "We sell electronics, fashion, home and kitchen goods, beauty, toys, bags and stationery.\nEach product has a page with its photos, description and price.",
    ),
    alt: L("سلة تسوق صفراء مليئة بمنتجات متنوعة", "A yellow shopping basket full of different products"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("المنتجات والأسعار والطلب.", "Products, prices and ordering."),
    items: [
      { question: L("كيف أجد منتجًا بعينه؟", "How do I find one product?"), answer: L("اكتب اسمه في خانة البحث، أو افتح قسمه من دليل الأقسام.", "Type its name in the search box, or open its category from the directory.") },
      { question: L("هل أطلب من أكثر من قسم؟", "Can I order from several categories?"), answer: L("نعم، أضف منتجات من كل الأقسام إلى السلة نفسها.", "Yes, add products from any category to the same cart.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("cut-hero"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("دكّان", "Dukkan"),
  description: L("إلكترونيات وأزياء ومنزل ومطبخ وعناية وألعاب وحقائب وقرطاسية.", "Electronics, fashion, home, kitchen, beauty, toys, bags and stationery."),
  categories: [
    ["electronics", "إلكترونيات", "Electronics", "over-ear-headphones"],
    ["fashion", "أزياء", "Fashion", "navy-orange-runner"],
    ["home", "المنزل", "Home", "green-velvet-armchair"],
    ["kitchen", "المطبخ", "Kitchen", "sage-stand-blender"],
    ["beauty", "العناية", "Beauty", "red-matte-lipstick"],
    ["kids", "الأطفال", "Kids", "toy-car"],
    ["bags", "حقائب", "Bags", "olive-saddle-bag"],
    ["stationery", "قرطاسية", "Stationery", "school-colour-pencils-tin"],
  ],
  items: [
    ["burgundy-baguette-bag", "bags", "حقيبة كتف عنابية", "Burgundy shoulder bag", 720, "حقيبة كتف صغيرة بسحّاب.", "A small shoulder bag with a zip.", { sold: 20 }],
    ["wax-crayons-set", "stationery", "أقلام شمع", "Wax crayons", 75, "مجموعة أقلام شمع ملونة.", "A set of coloured wax crayons."],
    ["pink-hair-dryer", "beauty", "مجفف شعر", "Hair dryer", 850, "مجفف شعر بدرجتي حرارة.", "A hair dryer with two heat settings.", { sold: 33 }],
    ["notebook-set", "stationery", "مجموعة دفاتر", "Notebook set", 180, "ثلاثة دفاتر بأغلفة ملونة.", "Three notebooks with coloured covers."],
    ["backpack", "bags", "حقيبة ظهر", "Backpack", 650, "حقيبة ظهر كحلية بجيب أمامي.", "A navy backpack with a front pocket."],
    ["navy-bomber-jacket", "fashion", "جاكيت كحلي", "Navy jacket", 1350, "جاكيت خفيف بسحّاب.", "A light zip-up jacket."],
    ["green-velvet-armchair", "home", "كرسي مخمل أخضر", "Green velvet armchair", 6900, "كرسي بذراعين مغطى بالمخمل.", "An armchair covered in velvet."],
    ["blue-zip-school-pencil-case", "stationery", "مقلمة زرقاء", "Blue pencil case", 95, "مقلمة قماش بسحّاب.", "A fabric pencil case with a zip."],
    ["cotton-shirt", "fashion", "قميص قطن", "Cotton shirt", 520, "قميص قطن أزرق بأزرار.", "A blue cotton button-up shirt."],
    ["olive-saddle-bag", "bags", "حقيبة زيتية بحزام طويل", "Olive crossbody bag", 690, "حقيبة بغطاء وإبزيم وحزام طويل.", "A crossbody bag with a flap and buckle."],
    ["wood-wall-clock", "home", "ساعة حائط خشبية", "Wooden wall clock", 430, "ساعة حائط بوجه خشبي.", "A wall clock with a wooden face."],
    ["navy-orange-runner", "fashion", "حذاء جري", "Running shoes", 1180, "حذاء جري خفيف بنعل برتقالي.", "Light running shoes with an orange sole."],
    ["school-colour-pencils-tin", "stationery", "أقلام تلوين", "Colouring pencils", 150, "أقلام تلوين في علبة معدنية.", "Colouring pencils in a metal tin."],
    ["throw-blanket", "home", "بطانية محبوكة", "Knitted blanket", 560, "بطانية محبوكة بأطراف.", "A knitted blanket with fringes."],
    ["leather-wallet", "bags", "محفظة جلد", "Leather wallet", 390, "محفظة جلد بنية بجيوب للبطاقات.", "A brown leather wallet with card slots."],
    ["cream-smart-speaker", "electronics", "مكبر صوت ذكي", "Smart speaker", 1450, "مكبر صوت كروي مغطى بالقماش.", "A round fabric-covered speaker."],
    ["wooden-stacking-rainbow", "kids", "قوس قزح خشبي", "Wooden rainbow", 260, "أقواس خشبية ملونة للتركيب.", "Coloured wooden arches to stack."],
    ["glass-jars", "kitchen", "برطمانات زجاج", "Glass jars", 290, "ثلاثة برطمانات بأغطية خشبية.", "Three glass jars with wooden lids."],
    ["charcoal-portable-speaker", "electronics", "مكبر صوت محمول", "Portable speaker", 990, "مكبر صوت محمول بحلقة حمل.", "A portable speaker with a carry loop."],
    ["desk-fan", "electronics", "مروحة مكتب", "Desk fan", 380, "مروحة صغيرة للمكتب.", "A small fan for the desk."],
    ["sage-stand-blender", "kitchen", "خلاط كهربائي", "Blender", 1250, "خلاط بإبريق زجاجي.", "A blender with a glass jug."],
    ["frying-pan", "kitchen", "مقلاة", "Frying pan", 410, "مقلاة سوداء بمقبض خشبي.", "A black frying pan with a wooden handle.", { sold: 47 }],
    ["white-sneaker", "fashion", "حذاء رياضي أبيض", "White sneakers", 890, "حذاء جلدي أبيض برباط.", "White leather lace-up sneakers.", { sold: 40 }],
    ["cream-toaster", "kitchen", "محمصة خبز", "Toaster", 980, "محمصة بفتحتين ودرجات تحميص.", "A two-slot toaster with browning levels."],
    ["water-flask", "kitchen", "زجاجة مياه", "Water bottle", 240, "زجاجة مياه معدنية بغطاء.", "A metal water bottle with a cap."],
    ["cobalt-pattern-plates", "kitchen", "أطباق منقوشة", "Patterned plates", 350, "طبقان بنقش أزرق.", "Two plates with a blue pattern."],
    ["face-cream", "beauty", "كريم للوجه", "Face cream", 270, "كريم للوجه في عبوة بغطاء.", "Face cream in a lidded jar."],
    ["makeup-brush-set", "beauty", "فرش مكياج", "Makeup brushes", 340, "مجموعة فرش مكياج بمقاسات مختلفة.", "Makeup brushes in different sizes."],
    ["perfume-bottle", "beauty", "عطر", "Perfume", 780, "عطر في زجاجة مربعة.", "Perfume in a square bottle.", { sold: 29 }],
    ["red-matte-lipstick", "beauty", "أحمر شفاه", "Red lipstick", 190, "أحمر شفاه مطفي.", "A matte red lipstick."],
    ["wooden-animal-puzzle", "kids", "أحجية خشبية", "Wooden puzzle", 140, "أحجية خشبية بقطع كبيرة.", "A wooden puzzle with large pieces."],
    ["grey-plush-elephant", "kids", "فيل محشو", "Plush elephant", 240, "دمية فيل محشوة.", "A soft plush elephant."],
    ["toy-car", "kids", "سيارة خشبية", "Wooden toy car", 160, "سيارة خشبية حمراء للأطفال.", "A red wooden toy car."],
    ["over-ear-headphones", "electronics", "سماعة رأس لاسلكية", "Wireless headphones", 1290, "سماعة رأس بوسائد أذن ناعمة.", "Over-ear headphones with soft cushions.", { sold: 88 }],
    ["smart-watch", "electronics", "ساعة ذكية", "Smart watch", 2350, "ساعة ذكية بحزام سيليكون.", "A smart watch with a silicone strap.", { sold: 74 }],
    ["table-lamp", "home", "مصباح طاولة", "Table lamp", 640, "مصباح بقاعدة سيراميك وغطاء قماش.", "A lamp with a ceramic base and a fabric shade.", { sold: 61 }],
    ["colour-building-bricks", "kids", "مكعبات تركيب", "Building bricks", 320, "مكعبات تركيب بألوان متعددة.", "Building bricks in many colours.", { sold: 54 }],
  ],
});
