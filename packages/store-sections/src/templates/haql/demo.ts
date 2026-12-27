/**
 * Haql's demo shop and its own copy: watering gear, digging tools, hand tools,
 * seeds and seedlings, and supplies for bees and poultry. Every line names what
 * is in the photo; nothing says how a crop will grow, where a thing was made or
 * how long it lasts. Pictures: `library-media/editions/haql/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "haql";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "products.button": L("كل المنتجات", "All products"),
    "tools.heading": L("مجرفة ومعزقة ومشط", "Spade, hoe and rake"),
    "watering.heading": L("خراطيم ومرشات ري", "Hoses, cans and sprayers"),
    "seeds.heading": L("بذور وشتلات وتربة", "Seeds, seedlings and soil"),
    "seeds.button": L("كل المنتجات", "All products"),
    "animals.heading": L("للنحل والدواجن", "For bees and poultry"),
    "animals.image_alt": L("أرض محروثة من أعلى، فيها صفوف شتلات خضراء وأنابيب ري سوداء", "A ploughed field from above, with rows of green seedlings and black drip pipes"),
  },
  { "hero.sprout": P("cut-sprout"), "seeds.plant": P("cut-sprout"), "animals.image": P("scene-field"), "newsletter.image": P("cut-sprout") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("عدد زراعية ولوازم ري وبذور", "Farm tools, watering gear and seeds")],
  hero: {
    title: L("من البذرة إلى الحصاد", "From seed to harvest"),
    line: L("عدد يدوية ولوازم ري وبذور، ومستلزمات للنحل والدواجن.", "Hand tools, watering gear and seeds, with supplies for bees and poultry."),
    cta: L("تسوّق المستلزمات الزراعية", "Shop farm supplies"),
    alt: L("عربة يد خضراء مملوءة بالتربة والشتلات", "A green wheelbarrow full of soil and seedlings"),
  },
  categories: { title: L("للأرض والزرع والحيوان", "For land, crops and animals") },
  products: { primary: { title: L("أدوات جاهزة للعمل", "Ready for work") } },
  newsletter: { title: L("بذور وعدد جديدة", "New seeds and tools"), line: L("رسالة عند إضافة بذور أو عدد أو لوازم ري جديدة.", "A message when new seeds, tools or watering gear are added.") },
  footer: { line: L("عدد زراعية ولوازم ري وبذور، ومستلزمات للنحل والدواجن.", "Farm tools, watering gear, seeds, and supplies for bees and poultry.") },
  about: {
    title: L("عدد ولوازم للزراعة", "Tools and farm supplies"),
    line: L("للري والحفر والبذور والنحل والدواجن.", "For watering, digging, seeds, bees and poultry."),
    text: L(
      "نبيع المستلزمات الزراعية: لوازم الري والرش، وعدد الحفر، والعدد اليدوية، والبذور والشتلات، ومستلزمات النحل والدواجن.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell farm supplies: watering and spraying gear, digging tools, hand tools, seeds and seedlings, and supplies for bees and poultry.\nEach product has a page with its description and price.",
    ),
    alt: L("أرض محروثة من أعلى، فيها صفوف شتلات خضراء وأنابيب ري سوداء", "A ploughed field from above, with rows of green seedlings and black drip pipes"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("المقاسات والاستخدام والطلب.", "Sizes, use and ordering."),
    items: [
      { question: L("كيف أعرف مقاس الخرطوم؟", "How do I find a hose's size?"), answer: L("راجع وصف المنتج في صفحته، أو اسألنا عن المقاس قبل الطلب.", "Check the description on the product's page, or ask us about the size before you order.") },
      { question: L("ما الفرق بين المجرفة والمعزقة؟", "What is the difference between a spade and a hoe?"), answer: L("نصل المجرفة على امتداد المقبض، للحفر ونقل التربة. ونصل المعزقة مائل على المقبض، لتفكيك سطح التربة.", "A spade's blade runs in line with the handle, for digging and moving soil. A hoe's blade is set at an angle, for breaking up the surface.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-field"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("حقل", "Haql"),
  description: L("عدد زراعية ولوازم ري وبذور، ومستلزمات للنحل والدواجن.", "Farm tools, watering gear, seeds, and supplies for bees and poultry."),
  categories: [
    ["watering", "الري والرش", "Watering and spraying", "garden-hose"],
    ["digging", "عدد الحفر والتسوية", "Digging and raking", "digging-spade"],
    ["hand", "عدد يدوية", "Hand tools", "pruning-shears"],
    ["seeds", "بذور وشتلات", "Seeds and seedlings", "tomato-seedling-tray"],
    ["animals", "نحل ودواجن", "Bees and poultry", "wooden-beehive"],
  ],
  // Newest first: the first eight are planted along the furrows.
  items: [
    ["wheelbarrow", "hand", "عربة يد خضراء", "Green wheelbarrow", 1850, "عربة معدنية بعجلة واحدة ومقبضين من الخشب.", "A metal barrow with one wheel and two wooden handles.", { featured: true }],
    ["pruning-shears", "hand", "مقص تقليم", "Pruning shears", 290, "مقص بنصل منحنٍ ومقبضين باللون الأحمر.", "Shears with a curved blade and red handles.", { sold: 30 }],
    ["metal-watering-can", "watering", "مرشة ماء معدنية", "Metal watering can", 420, "مرشة رمادية بمقبضين ورأس مثقّب.", "A grey can with two handles and a sprinkler head.", { sold: 40 }],
    ["leather-work-gloves", "hand", "قفازات عمل من الجلد", "Leather work gloves", 240, "زوج قفازات بلون العسل بخياطة ظاهرة.", "A pair of honey-coloured gloves with visible stitching."],
    ["knapsack-sprayer", "watering", "مرش يُحمل على الظهر", "Knapsack sprayer", 1150, "خزان أبيض بحزامين للكتف وذراع رش طويلة.", "A white tank with two shoulder straps and a long spray arm."],
    ["hand-trowel", "hand", "مجرفة يد صغيرة", "Hand trowel", 135, "مجرفة قصيرة بنصل معدني ومقبض خشبي.", "A short trowel with a metal blade and a wooden handle."],
    ["curved-sickle", "hand", "منجل بمقبض خشبي", "Sickle with a wooden handle", 160, "منجل بنصل مقوّس داكن.", "A sickle with a dark curved blade."],
    ["potting-soil-bag", "seeds", "كيس تربة زراعية", "Bag of potting soil", 95, "تربة داكنة في كيس ورقي.", "Dark potting soil in a paper bag."],
    ["garden-hose", "watering", "خرطوم ماء مع مسدس رش", "Hose with a spray gun", 680, "خرطوم أخضر ملفوف ومعه وصلات ومسدس رش.", "A coiled green hose with fittings and a spray gun.", { sold: 20 }],
    ["drip-pipe-roll", "watering", "لفة أنبوب ري بالتنقيط", "Roll of drip pipe", 890, "أنبوب أسود ملفوف للري بالتنقيط.", "A roll of black pipe for drip watering."],
    ["brass-sprinkler", "watering", "رشاش ري نحاسي", "Brass sprinkler", 340, "رشاش دوّار على وتد يُغرس في الأرض.", "A rotating sprinkler on a spike that goes into the ground."],
    ["drip-emitters", "watering", "نقّاطات ووصلات ري", "Drippers and connectors", 120, "نقّاطات ووصلات سوداء لأنابيب التنقيط.", "Black drippers and connectors for drip pipes."],
    ["hand-sprayer", "watering", "بخاخ يدوي بالضغط", "Hand pressure sprayer", 185, "بخاخ برتقالي بمضخة في أعلاه.", "An orange sprayer with a pump on top."],
    ["digging-spade", "digging", "مجرفة حفر", "Digging spade", 380, "مجرفة بنصل مدبّب ومقبض خشبي.", "A spade with a pointed blade and a wooden handle."],
    ["garden-fork", "digging", "شوكة أرض بأربعة أسنان", "Four-prong garden fork", 420, "شوكة معدنية بمقبض خشبي.", "A metal fork with a wooden handle."],
    ["garden-hoe", "digging", "معزقة بمقبض طويل", "Long-handled hoe", 350, "معزقة بنصل عريض ومقبض خشبي.", "A hoe with a wide blade and a wooden handle."],
    ["garden-rake", "digging", "مشط أرض معدني", "Metal garden rake", 330, "مشط بأسنان معدنية ومقبض خشبي.", "A rake with metal teeth and a wooden handle."],
    ["tomato-seedling-tray", "seeds", "شتلات طماطم", "Tomato seedlings", 150, "شتلات صغيرة في صينية سوداء.", "Young plants in a black tray."],
    ["seed-packets", "seeds", "خمسة أكياس بذور", "Five seed packets", 75, "بذور في أكياس ورقية صغيرة.", "Seeds in small paper packets."],
    ["maize-seed-sack", "seeds", "كيس بذور ذرة", "Sack of maize seed", 260, "بذور ذرة صفراء في كيس من الخيش.", "Yellow maize seed in a burlap sack."],
    ["wooden-beehive", "animals", "خلية نحل خشبية", "Wooden beehive", 1650, "خلية من طابقين بغطاء معدني.", "A two-box hive with a metal lid."],
    ["poultry-feeder", "animals", "معلفة دواجن معلّقة", "Hanging poultry feeder", 210, "معلفة بيضاء وحمراء بمقبض للتعليق.", "A white and red feeder with a handle to hang it."],
    ["bee-smoker", "animals", "مدخّن نحل", "Bee smoker", 480, "مدخّن معدني بمنفاخ بنّي.", "A metal smoker with brown bellows."],
    ["poultry-drinker", "animals", "سقّاية دواجن", "Poultry drinker", 190, "سقّاية بقاعدة حمراء ومقبض.", "A drinker with a red base and a handle."],
  ],
});
