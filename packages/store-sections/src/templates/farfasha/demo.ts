/**
 * Farfasha's demo toy shop and its own copy: plush toys, blocks, cars, puzzles,
 * outdoor play and colouring. Every line names a toy; no age, safety or
 * learning claim, and no promise about wrapping or delivery. Pictures:
 * `library-media/editions/farfasha/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "farfasha";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "train.heading": L("قطار الألعاب", "The toy train"),
    "train.button": L("كل المنتجات", "All products"),
    "plush.heading": L("دببة وأصدقاؤها", "Bears and friends"),
    "plush.button": L("كل المنتجات", "All products"),
    "plush.image_alt": L("ديناصور أخضر محشو يجلس ويبتسم", "A green plush dinosaur sitting and smiling"),
    "puzzle.heading": L("القطعة الناقصة", "The missing piece"),
    "puzzle.button": L("كل المنتجات", "All products"),
    "crayons.heading": L("أقلام وألوان", "Crayons and paints"),
    "crayons.button": L("كل المنتجات", "All products"),
    "newsletter.image_alt": L("برج من المكعبات الخشبية الملوّنة على الأرض", "A tower of coloured wooden blocks on the floor"),
  },
  { "hero.rocket": P("cut-rocket"), "plush.image": P("cut-dino"), "newsletter.image": P("scene-tower") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("دمى ومكعبات وعربات وألغاز وألوان", "Plush toys, blocks, cars, puzzles and colours")],
  hero: {
    title: L("دببة ومكعبات وعربات", "Bears, bricks, cars"),
    line: L("دمى محشوة وألعاب خشبية وألغاز وألوان.", "Plush toys, wooden toys, puzzles and colours."),
    cta: L("تسوّق الألعاب", "Shop toys"),
    alt: L("دبّ محشو حوله حلقات ملوّنة وكرة وسيارة وقطار وبطة ومكعبات", "A teddy bear among stacking rings, a ball, a car, a train, a duck and bricks"),
  },
  products: { primary: { title: L("جدار الألعاب", "The toy wall") } },
  newsletter: { title: L("مكعب جديد فوق البرج", "One more block on top"), line: L("رسالة عند وصول لعبة جديدة.", "A message when a new toy arrives.") },
  footer: { line: L("دمى ومكعبات وعربات وألغاز وألوان.", "Plush toys, blocks, cars, puzzles and colours.") },
  about: {
    title: L("ألعاب تملأ الأرض", "Toys all over the floor"),
    line: L("دمى ومكعبات وعربات وألغاز.", "Plush toys, blocks, cars and puzzles."),
    text: L(
      "هنا الدمى المحشوة والمكعبات والقطارات والألغاز، ومعها الدراجات والكرات للعب في الخارج.\nوتجد أيضًا أقلام الشمع والألوان المائية ودفاتر التلوين، ووصف كل لعبة في صفحتها.",
      "Here you'll find plush toys, blocks, trains and puzzles, with bikes and balls for playing outdoors.\nThere are also crayons, watercolours and colouring books, each described on its own page.",
    ),
    alt: L("أربع دمى محشوة على مقعد بجوار النافذة", "Four plush toys on a window seat"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن لعبة أو عن طلبك.", "Ask us about a toy or your order.") },
  faq: {
    line: L("الألعاب والمقاسات والطلب.", "Toys, sizes and ordering."),
    items: [
      {
        question: L("أين أجد مقاس اللعبة وعدد قطعها؟", "Where do I find a toy's size and number of pieces?"),
        answer: L("اقرأ وصف اللعبة في صفحتها، وإن لم تجد ما تبحث عنه فاسألنا من صفحة التواصل.", "Read the description on the toy's page. If something is missing, ask us from the contact page."),
      },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-plush"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("فرفشة", "Farfasha"),
  description: L("دمى ومكعبات وعربات وألغاز وألوان.", "Plush toys, blocks, cars, puzzles and colours."),
  categories: [
    ["plush", "دمى محشوة", "Plush toys", "crochet-bunny"],
    ["blocks", "مكعبات", "Blocks", "colour-building-bricks"],
    ["wheels", "عربات وقطارات", "Cars and trains", "red-toy-car"],
    ["puzzles", "ألغاز", "Puzzles", "wooden-animal-puzzle"],
    ["outdoor", "ألعاب خارجية", "Outdoor play", "white-match-football"],
    ["colours", "تلوين", "Colouring", "wax-crayons-set"],
  ],
  items: [
    ["beige-teddy-bear", "plush", "دبّ محشو", "Teddy bear", 450, "دبّ بيج محشو في وضع الجلوس.", "A beige stuffed bear in a sitting pose."],
    ["wooden-stacking-rainbow", "blocks", "قوس قزح خشبي", "Wooden rainbow", 390, "أقواس خشبية ملوّنة تتراكب فوق بعضها.", "Coloured wooden arches that stack over each other."],
    ["wooden-toy-train", "wheels", "قطار بثلاث عربات", "Train with three wagons", 420, "قطار خشبي بقاطرة حمراء وثلاث عربات ملوّنة.", "A wooden train with a red engine and three coloured wagons."],
    ["floor-puzzle-landscape", "puzzles", "لغز المنظر الطبيعي", "Landscape puzzle", 220, "قطع كبيرة تكوّن شجرة وجبالًا ونهرًا.", "Large pieces that make a tree, mountains and a river."],
    ["grey-plush-elephant", "plush", "فيل محشو", "Plush elephant", 380, "فيل رمادي بأذنين كبيرتين.", "A grey elephant with big ears."],
    ["kids-surprise-box", "blocks", "صندوق ألعاب خشبية", "Box of wooden toys", 690, "حلقات وسيارة وفيل ومكعبات وأقلام شمع في صندوق واحد.", "Rings, a car, an elephant, blocks and crayons in one box."],
    ["plain-wooden-blocks", "blocks", "مكعبات خشبية", "Wooden blocks", 340, "مكعبات وأقواس ومثلثات من الخشب.", "Wooden cubes, arches and triangles."],
    ["cut-dino", "plush", "ديناصور محشو", "Plush dinosaur", 520, "ديناصور أخضر بأشواك من القماش.", "A green dinosaur with fabric spikes."],
    ["plush-camel", "plush", "جمل محشو", "Plush camel", 360, "جمل بني بسنام واحد.", "A brown camel with one hump."],
    ["crochet-bear", "plush", "دبّ كروشيه", "Crochet bear", 260, "دبّ من الخيط القطني بربطة عنق صفراء.", "A cotton yarn bear with a yellow bow tie."],
    ["crochet-elephant", "plush", "فيل كروشيه", "Crochet elephant", 280, "فيل من الخيط القطني يقف على أربع.", "A cotton yarn elephant standing on all fours."],
    ["crochet-bunny", "plush", "أرنب كروشيه", "Crochet bunny", 240, "أرنب أبيض بأذنين طويلتين.", "A white bunny with long ears."],
    ["orange-training-football", "outdoor", "كرة برتقالية", "Orange ball", 190, "كرة قدم برتقالية للعب في الخارج.", "An orange football for playing outdoors."],
    ["kids-balance-bike", "outdoor", "دراجة توازن", "Balance bike", 1650, "دراجة زرقاء بلا دوّاسات.", "A blue bike with no pedals."],
    ["white-match-football", "outdoor", "كرة خضراء وبيضاء", "Green and white ball", 210, "كرة قدم بيضاء بنقش أخضر.", "A white football with green panels."],
    ["adult-kick-scooter", "outdoor", "سكوتر بعجلتين", "Two-wheel scooter", 980, "سكوتر أسود قابل للطي.", "A black folding scooter."],
    ["matte-cycling-helmet", "outdoor", "خوذة دراجة", "Bike helmet", 420, "خوذة خضراء بفتحات تهوية وحزام للذقن.", "A green helmet with vents and a chin strap."],
    ["big-ball", "outdoor", "كرة كحلية وبيضاء", "Navy and white ball", 220, "كرة قدم بيضاء بخطوط كحلية.", "A white football with navy stripes."],
    ["wax-crayons-set", "colours", "أقلام شمع", "Wax crayons", 85, "اثنا عشر لونًا من الشمع.", "Twelve wax colours."],
    ["watercolor-pan-tin", "colours", "ألوان مائية", "Watercolours", 240, "علبة معدنية بأقراص ألوان مائية.", "A metal tin of watercolour pans."],
    ["brush-marker-set", "colours", "أقلام تلوين بسنّين", "Markers", 195, "أقلام بألوان مختلفة.", "Coloured pens with two tips."],
    ["gouache-jar-set", "colours", "ستة ألوان جواش", "Six gouache jars", 260, "ستة برطمانات من ألوان الجواش.", "Six jars of gouache paint."],
    ["school-colour-pencils-tin", "colours", "أقلام خشبية ملوّنة", "Colour pencils", 230, "أقلام خشبية ملوّنة في علبة معدنية.", "Colour pencils in a metal tin."],
    ["colouring-book", "colours", "دفتر تلوين", "Colouring book", 75, "رسوم كبيرة بخطوط واضحة.", "Large drawings with clear lines."],
    ["colour-building-bricks", "blocks", "مكعبات تركيب", "Building bricks", 320, "مكعبات بلاستيكية ملوّنة تتداخل معًا.", "Coloured plastic bricks that click together.", { sold: 98 }],
    ["red-toy-car", "wheels", "سيارة حمراء", "Red car", 280, "سيارة حمراء بأربع عجلات.", "A red car with four wheels.", { sold: 96 }],
    ["wooden-animal-puzzle", "puzzles", "لغز الفيل الخشبي", "Elephant puzzle", 180, "لغز خشبي بقطع كبيرة على شكل فيل وشجرة.", "A wooden puzzle with large elephant and tree pieces.", { sold: 94 }],
    ["wooden-board-game-set", "puzzles", "لعبة إكس أو", "Noughts and crosses", 210, "لوح خشبي بقطع حمراء وزرقاء للاعبين اثنين.", "A wooden board with red and blue pieces for two players.", { sold: 92 }],
    ["cut-rocket", "wheels", "صاروخ خشبي", "Wooden rocket", 290, "صاروخ خشبي بأجنحة حمراء.", "A wooden rocket with red fins.", { sold: 90 }],
    ["teal-dome-tent", "outdoor", "خيمة للحديقة", "Garden tent", 1200, "خيمة خضراء بباب بسحّاب.", "A green tent with a zip door.", { sold: 88 }],
    ["coloured-paper-pack", "colours", "ورق ملوّن", "Coloured paper", 95, "أوراق ملوّنة للقص واللصق.", "Coloured sheets for cutting and gluing.", { sold: 86 }],
    ["training-cones-stack", "outdoor", "أقماع للملعب", "Field cones", 150, "أقماع برتقالية لتحديد الملعب.", "Orange cones for marking out a field.", { sold: 84 }],
  ],
});
