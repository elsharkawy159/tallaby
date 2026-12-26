/**
 * Taaqa's demo shop and its own copy: protein, creatine and aminos, vitamins,
 * bars and nuts, gym gear. Every line names products, flavours, forms or
 * weights; no health or result claim, no offer, no promise. Pictures:
 * `library-media/editions/taaqa/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "taaqa";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "hero.word": L("بروتين", "PROTEIN"),
    "grid.heading": L("قبل التمرين وبعده", "Before and after training"),
    "grid.image_alt": L("حامل أوزان في صالة تمرين", "A dumbbell rack in a gym"),
    "shaker.heading": L("اخلط ورجّ", "Scoop it, shake it"),
    "shaker.button": L("كل أدوات التمرين", "All gym gear"),
    "shaker.image_alt": L("زجاجة خلط سوداء حولها مشروب بالفانيليا", "A black shaker bottle with a splash of vanilla drink"),
    "newsletter.image_alt": L("كرة حديدية على أرضية صالة تمرين", "A kettlebell on a gym floor"),
  },
  { "grid.image": P("scene-weights"), "shaker.image": P("cut-shaker"), "newsletter.image": P("scene-kettlebell") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("بروتين وكرياتين وفيتامينات وألواح وأدوات تمرين", "Protein, creatine, vitamins, bars and gym gear")],
  hero: {
    title: L("شوكولاتة في كل مكيال", "Chocolate in every scoop"),
    line: L("مسحوق وكبسولات وألواح، بنكهات وأحجام مختلفة.", "Powders, capsules and bars in different flavours and sizes."),
    cta: L("تسوّق الآن", "Shop now"),
    alt: L("علبة بروتين سوداء يتناثر حولها مسحوق الشوكولاتة", "A black protein tub bursting with chocolate powder"),
  },
  categories: { title: L("من البروتين إلى الأوزان", "From protein to weights") },
  products: { primary: { title: L("حمّل الأوزان", "Load the bar") } },
  newsletter: { title: L("نكهة جديدة وصلت", "A new flavour is in"), line: L("رسالة عند إضافة منتج أو نكهة جديدة.", "A message when a new product or flavour is added.") },
  footer: { line: L("مكملات رياضية وفيتامينات وألواح وأدوات تمرين.", "Sports supplements, vitamins, bars and gym gear.") },
  about: {
    title: L("مكملات وأوزان", "Supplements and weights"),
    line: L("بروتين وكرياتين وفيتامينات وأدوات تمرين.", "Protein, creatine, vitamins and gym gear."),
    text: L(
      "نبيع البروتين والكرياتين والأحماض الأمينية والفيتامينات والألواح والمكسرات وأدوات التمرين.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell protein, creatine, aminos, vitamins, bars, nuts and gym gear.\nEach product has a page with its description and price.",
    ),
    alt: L("صالة تمرين فيها أوزان ومقعد", "A gym with weights and a bench"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو نكهة أو عن طلبك.", "Ask us about a product, a flavour or your order.") },
  faq: {
    line: L("النكهات والأحجام والطلب.", "Flavours, sizes and ordering."),
    items: [
      { question: L("كيف أختار النكهة والحجم؟", "How do I choose a flavour and size?"), answer: L("افتح صفحة المنتج، وستجد الخيارات المتاحة قبل زر الإضافة إلى السلة.", "Open the product page: the available options are above the add-to-cart button.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-gym"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("طاقة", "Taaqa"),
  description: L("مكملات رياضية وفيتامينات وألواح وأدوات تمرين.", "Sports supplements, vitamins, bars and gym gear."),
  categories: [
    ["protein", "بروتين", "Protein", "whey-tub-black"],
    ["amino", "كرياتين وأمينو", "Creatine + aminos", "bcaa-tub"],
    ["vitamins", "فيتامينات", "Vitamins", "omega-softgels"],
    ["snacks", "وجبات خفيفة", "Snacks", "protein-bar"],
    ["gear", "أدوات التمرين", "Gym gear", "cast-iron-kettlebell"],
  ],
  items: [
    ["whey-tub-black", "protein", "واي بروتين شوكولاتة", "Chocolate whey", 1850, "مسحوق مصل اللبن بنكهة الشوكولاتة في علبة.", "Chocolate-flavoured whey powder in a tub.", { featured: true }],
    ["pre-workout-tub", "amino", "مسحوق ما قبل التمرين", "Pre-workout powder", 890, "مسحوق بنكهة الفواكه الحمراء، يُخلط بالماء.", "A red fruit powder to mix with water."],
    ["bcaa-tub", "amino", "BCAA بالتفاح الأخضر", "Green apple BCAA", 760, "أحماض أمينية بنكهة التفاح الأخضر.", "Amino acids in green apple flavour."],
    ["cast-iron-kettlebell", "gear", "كرة حديدية", "Kettlebell", 980, "كرة من الحديد الزهر بمقبض عريض.", "A cast-iron kettlebell with a wide handle."],
    ["omega-softgels", "vitamins", "أوميجا 3", "Omega 3", 420, "كبسولات زيت سمك لينة في زجاجة.", "Fish oil softgels in a bottle.", { sold: 25 }],
    ["creatine-jar", "amino", "كرياتين أحادي", "Creatine monohydrate", 690, "مسحوق كرياتين بدون نكهة.", "Unflavoured creatine powder.", { featured: true, sold: 23 }],
    ["shaker-bottle", "gear", "زجاجة خلط بسلك", "Shaker with wire ball", 180, "زجاجة خلط بغطاء محكم وكرة سلكية.", "A shaker with a tight lid and a wire ball.", { featured: true }],
    ["isolate-pouch", "protein", "بروتين معزول فانيليا", "Vanilla isolate", 2100, "بروتين معزول بنكهة الفانيليا في كيس.", "Vanilla-flavoured protein isolate in a pouch."],
    ["mass-gainer-bag", "protein", "بروتين وكربوهيدرات", "Protein and carb powder", 1650, "مسحوق بروتين وكربوهيدرات في كيس كبير.", "Protein and carbohydrate powder in a large bag."],
    ["collagen-jar", "protein", "مسحوق كولاجين", "Collagen powder", 740, "مسحوق كولاجين بدون نكهة مع مكيال.", "Unflavoured collagen powder with a scoop.", { sold: 27 }],
    ["multivitamin-bottle", "vitamins", "فيتامينات متعددة", "Multivitamin", 380, "أقراص فيتامينات ومعادن في زجاجة.", "Vitamin and mineral tablets in a bottle.", { sold: 29 }],
    ["zinc-bottle", "vitamins", "زنك", "Zinc", 260, "أقراص زنك في زجاجة.", "Zinc tablets in a bottle.", { sold: 26 }],
    ["protein-bar", "snacks", "لوح بروتين بالشوكولاتة", "Chocolate protein bar", 75, "لوح بروتين مغطى بالشوكولاتة.", "A protein bar covered in chocolate.", { sold: 30 }],
    ["mixed-nuts-jar", "snacks", "مكسرات وتمر", "Nuts and dates", 340, "لوز وكاجو وجوز وتمر في برطمان.", "Almonds, cashews, walnuts and dates in a jar.", { sold: 28 }],
    ["raw-almonds", "snacks", "لوز نيء", "Raw almonds", 290, "لوز كامل غير مملح.", "Whole unsalted almonds.", { sold: 21 }],
    ["roasted-cashews", "snacks", "كاجو محمص", "Roasted cashews", 320, "كاجو محمص كامل.", "Whole roasted cashews.", { sold: 22 }],
    ["dark-chocolate-bar", "snacks", "شوكولاتة داكنة", "Dark chocolate", 95, "لوح شوكولاتة داكنة.", "A bar of dark chocolate.", { sold: 24 }],
    ["black-hex-dumbbells-pair", "gear", "زوج أوزان سداسية", "Hex dumbbells, pair", 1450, "زوج أوزان مغطى بالمطاط بمقبض معدني.", "A pair of rubber dumbbells with metal grips."],
    ["weightlifting-gloves", "gear", "قفازات رفع أوزان", "Lifting gloves", 260, "قفازات مبطنة بأصابع مفتوحة.", "Padded gloves with open fingers."],
    ["leather-lifting-belt", "gear", "حزام رفع أوزان", "Lifting belt", 720, "حزام جلد عريض بإبزيم معدني.", "A wide leather belt with a metal buckle."],
    ["resistance-bands-set", "gear", "طقم أحبال مقاومة", "Resistance band set", 450, "خمسة أحبال ملونة بمقبضين.", "Five coloured bands with two handles."],
    ["adjustable-dial-dumbbell", "gear", "دمبل قابل للتعديل", "Adjustable dumbbell", 3200, "دمبل يتغير وزنه بقرص، مع قاعدة.", "A dumbbell with a weight dial and a base."],
    ["textured-foam-roller", "gear", "أسطوانة فوم", "Foam roller", 310, "أسطوانة فوم بسطح بارز.", "A foam roller with a raised surface."],
    ["fabric-loop-bands", "gear", "أربطة قماش مطاطية", "Fabric loop bands", 240, "ثلاثة أربطة قماش بمقاومة مختلفة.", "Three fabric bands with different resistance."],
    ["doorway-pull-up-bar", "gear", "عقلة للباب", "Doorway pull-up bar", 650, "عقلة معدنية تثبت في إطار الباب.", "A metal bar that hangs on a door frame."],
    ["adjustable-weight-bench", "gear", "مقعد تمرين", "Weight bench", 3900, "مقعد مبطن بظهر متعدد الزوايا.", "A padded bench with an adjustable back."],
    ["black-gym-duffel", "gear", "حقيبة رياضية", "Gym bag", 590, "حقيبة سوداء بحمالة كتف.", "A black duffel bag with a shoulder strap."],
  ],
});
