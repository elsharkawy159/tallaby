/**
 * Aleef's demo pet shop and its own copy: food, toys, beds and grooming for
 * dogs, cats and birds. Every line names what is on the shelf; no health
 * claim, no promise about food or delivery. Pictures:
 * `library-media/editions/aleef/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "aleef";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "hero.second_alt": L("قطة برتقالية تنظر إلى أعلى", "A ginger cat looking up"),
    "toys.heading": L("صندوق الألعاب", "The toy box"),
    "toys.button": L("كل المنتجات", "All products"),
    "friends.heading": L("على غصن واحد", "All on one perch"),
    "friends.button": L("كل المنتجات", "All products"),
    "friends.image_alt": L("ببغاء أخضر على غصن خشبي", "A green budgie on a wooden perch"),
    "cosy.heading": L("أسرّة وبطانيات", "Beds and blankets"),
    "cosy.button": L("كل المنتجات", "All products"),
    "cosy.image_alt": L("بيت قطط من اللباد بوسادة صفراء", "A felt cat house with a yellow cushion"),
    "bones.heading": L("قائمة الشهر", "The monthly list"),
    "bones.button": L("كل المنتجات", "All products"),
    "newsletter.image_alt": L("ألعاب من الحبال والقماش على بطانية صفراء", "Rope and fabric toys on a yellow blanket"),
  },
  { "hero.second": P("cut-cat"), "friends.image": P("cut-parrot"), "cosy.image": P("scene-bed"), "newsletter.image": P("scene-toys") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("طعام وألعاب وأسرّة للكلاب والقطط والطيور", "Food, toys and beds for dogs, cats and birds")],
  hero: {
    title: L("شوارب وذيول", "Whiskers and tails"),
    line: L("طعام وألعاب وأسرّة للكلاب والقطط والطيور.", "Food, toys and beds for dogs, cats and birds."),
    cta: L("تسوّق الآن", "Shop now"),
    alt: L("كلب ذهبي ينظر إلى الأمام", "A golden retriever looking ahead"),
  },
  categories: { title: L("من يطرق الباب؟", "Who's at the door?") },
  products: { primary: { title: L("أكياس وعلب وبرطمانات", "Bags, cans and jars") } },
  newsletter: { title: L("لعبة جديدة في الصندوق", "A new toy in the box"), line: L("رسالة عند وصول منتج جديد.", "A message when something new arrives.") },
  footer: { line: L("طعام وألعاب وأسرّة للكلاب والقطط والطيور.", "Food, toys and beds for dogs, cats and birds.") },
  about: {
    title: L("باب لكل حيوان", "A door for every pet"),
    line: L("طعام وألعاب ومستلزمات للحيوانات.", "Food, toys and supplies for pets."),
    text: L("هنا طعام الكلاب والقطط والطيور، وأطباقها، وألعاب من الحبال والمطاط والقماش.\nوتجد أيضًا الأسرّة والبطانيات وأدوات العناية بالوبر، ووصف كل منتج في صفحته.", "Here you'll find food and bowls for dogs, cats and birds, and toys made of rope, rubber and fabric.\nThere are also beds, blankets and grooming tools, each described on its own page."),
    alt: L("متجر حيوانات فيه أسرّة وأطواق وسلال ألعاب", "A pet shop with beds, collars and baskets of toys"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("الطعام والمقاسات والطلب.", "Food, sizes and ordering."),
    items: [{ question: L("كيف أختار مقاس الطوق أو السرير؟", "How do I choose a collar or bed size?"), answer: L("اقرأ المقاسات في صفحة المنتج، ثم قارنها بمقاس حيوانك.", "Read the sizes on the product page, then compare them with your pet's.") }, ...ORDER_QUESTIONS],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-dog") }, story: P("scene-story"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("أليف", "Aleef"),
  description: L("طعام وألعاب وأسرّة للكلاب والقطط والطيور.", "Food, toys and beds for dogs, cats and birds."),
  categories: [
    ["dogs", "كلاب", "Dogs", "cut-dog"],
    ["cats", "قطط", "Cats", "cut-cat"],
    ["birds", "طيور", "Birds", "cut-parrot"],
    ["toys", "ألعاب", "Toys", "rubber-ball"],
    ["beds", "أسرّة", "Beds", "pet-bed"],
    ["grooming", "عناية بالوبر", "Grooming", "fur-brush"],
  ],
  items: [
    ["dog-kibble-bag", "dogs", "طعام جاف للكلاب", "Dry dog food", 640, "حبوب طعام جافة للكلاب في كيس كبير.", "Dry kibble for dogs in a large bag."],
    ["cat-kibble-bag", "cats", "طعام جاف للقطط", "Dry cat food", 520, "حبوب طعام صغيرة للقطط.", "Small dry kibble for cats."],
    ["treat-jar", "dogs", "برطمان بسكويت", "Biscuit jar", 210, "بسكويت للكلاب على شكل عظمة.", "Bone-shaped biscuits for dogs."],
    ["wet-food-cans", "cats", "علب طعام رطب", "Wet food cans", 180, "ثلاث علب من الطعام الرطب للقطط.", "Three cans of wet food for cats."],
    ["rope-toy", "toys", "حبل للشدّ", "Tug rope", 120, "حبل قطني ملوّن بعقدتين.", "A colourful cotton rope with two knots."],
    ["plush-elephant", "toys", "فيل محشو", "Plush elephant", 240, "لعبة قماشية محشوة بأذنين كبيرتين.", "A stuffed fabric toy with big ears."],
    ["rubber-ball", "toys", "كرة مطاطية", "Rubber ball", 95, "كرة مطاط حمراء بنقش بارز.", "A red rubber ball with a raised pattern."],
    ["crochet-bunny", "toys", "أرنب كروشيه", "Crochet bunny", 190, "أرنب من الخيط القطني بأذنين طويلتين.", "A cotton yarn bunny with long ears."],
    ["spiky-balls", "toys", "كرتان مطاطيتان", "Two rubber balls", 130, "كرة ملساء وأخرى بنتوءات.", "One smooth ball and one with soft spikes."],
    ["plush-camel", "toys", "جمل محشو", "Plush camel", 260, "لعبة قماشية محشوة على شكل جمل.", "A stuffed fabric toy camel."],
    ["big-ball", "toys", "كرة كبيرة", "Big ball", 220, "كرة كبيرة للعب في الخارج.", "A big ball for playing outdoors."],
    ["pet-bed", "beds", "سرير دائري", "Round bed", 750, "سرير دائري بحواف مرتفعة.", "A round bed with raised sides."],
    ["knit-throw", "beds", "بطانية محبوكة", "Knitted blanket", 390, "بطانية خضراء بغرز سميكة.", "A green blanket in a chunky knit."],
    ["toy-basket", "beds", "سلة بمقبضين", "Basket with handles", 340, "سلة منسوجة لحفظ الألعاب والبطانيات.", "A woven basket for toys and blankets."],
    ["linen-cushion", "beds", "وسادة كتان", "Linen cushion", 230, "وسادة مربعة بغطاء من الكتان.", "A square cushion with a linen cover."],
    ["fleece-blanket", "beds", "بطانية رمادية", "Grey blanket", 280, "بطانية من قماش الفليس.", "A fleece blanket."],
    ["bird-cage", "birds", "قفص بمجثمين", "Cage with two perches", 890, "قفص أبيض بمجثمين ووعاءين للطعام.", "A white cage with two perches and two feeders."],
    ["melon-seeds", "birds", "بذور للطيور", "Bird seeds", 85, "بذور بيضاء لوعاء الطعام.", "White seeds for the feeder."],
    ["bird-seed", "birds", "خلطة بذور", "Mixed bird seed", 130, "خلطة بذور ملونة في برطمان بغطاء خشبي.", "Mixed seeds in a jar with a wooden lid."],
    ["steel-bowl-set", "dogs", "طبقان من الستيل", "Two steel bowls", 260, "طبق للطعام وطبق للماء بقاعدة مطاطية.", "One bowl for food and one for water, with rubber bases.", { sold: 95 }],
    ["wet-food-pouches", "cats", "أكياس طعام رطب", "Wet food pouches", 135, "ثلاثة أكياس طعام رطب للقطط.", "Three pouches of wet food for cats.", { sold: 92 }],
    ["litter-box", "cats", "صندوق رمل مغلق", "Covered litter box", 680, "صندوق رمل بغطاء وباب شفاف.", "A litter box with a lid and a clear door.", { sold: 90 }],
    ["fur-shampoo", "grooming", "شامبو للوبر", "Fur shampoo", 160, "شامبو لوبر الكلاب والقطط.", "Shampoo for dog and cat fur.", { sold: 88 }],
    ["dog-leash", "dogs", "طوق ومقود", "Collar and leash", 230, "طوق ومقود من النايلون الأصفر.", "A yellow nylon collar and leash.", { sold: 86 }],
    ["ceramic-bowl", "cats", "طبق سيراميك", "Ceramic bowl", 145, "طبق سيراميك واسع للطعام الجاف.", "A wide ceramic bowl for dry food.", { sold: 84 }],
    ["fur-brush", "grooming", "فرشاة للوبر", "Fur brush", 125, "فرشاة بأسنان معدنية رفيعة ومقبض مريح.", "A brush with fine metal pins and an easy handle.", { sold: 82 }],
    ["cleaning-wipes", "grooming", "مناديل مبللة", "Wet wipes", 70, "مناديل مبللة لتنظيف الأقدام والوبر.", "Wet wipes for paws and fur.", { sold: 80 }],
    ["food-jars", "dogs", "برطمانات للطعام", "Food storage jars", 310, "أربعة برطمانات زجاجية بأغطية خشبية.", "Four glass jars with wooden lids."],
    ["cat-tree", "cats", "شجرة تسلّق للقطط", "Cat tree", 1450, "منصتان وبيت صغير وأعمدة للخدش.", "Two platforms, a small house and scratching posts."],
    ["wide-comb", "grooming", "مشط واسع", "Wide comb", 60, "مشط بأسنان واسعة للوبر الطويل.", "A wide-tooth comb for long fur."],
    ["fur-clipper", "grooming", "ماكينة قص الوبر", "Fur clipper", 720, "ماكينة قص لاسلكية بمشط قابل للتعديل.", "A cordless clipper with an adjustable comb."],
    ["drying-towels", "grooming", "ثلاث مناشف", "Three towels", 175, "ثلاث مناشف من الألياف الدقيقة.", "Three microfibre towels."],
  ],
});
