/**
 * Khallat's demo store and its own copy: mixers, cooking, breakfast and coffee
 * machines, home and personal care appliances. Every line names the machine;
 * nothing promises power, a warranty, a delivery or an offer.
 * Pictures: `library-media/editions/khallat/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "khallat";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "toaster.heading": L("فطور ساخن ومقرمش", "Hot, crisp breakfast"),
    "dials.heading": L("على أعلى درجة", "Turned all the way up"),
    "coffee.heading": L("قهوة برغوة كثيفة", "Coffee with thick foam"),
    "coffee.image_alt": L("ماكينة إسبريسو تصبّ فنجانين على سطح خشبي", "An espresso machine pouring two cups on a wooden counter"),
    "ironing.heading": L("كيّ وتنظيف وتهوية", "Irons, vacuums and a fan"),
    "newsletter.image_alt": L("مطبخ بخزائن خضراء فاتحة وأجهزة على سطح خشبي", "A kitchen with pale green cupboards and appliances on a wooden counter"),
  },
  { "coffee.image": P("scene-espresso"), "newsletter.image": P("scene-kitchen") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("أجهزة المطبخ والقهوة والبيت", "Kitchen, coffee and home appliances")],
  hero: {
    title: L("اخفق واعجن واخلط", "Whip, knead, blend"),
    line: L("خلاطات وعجّانات وأفران وماكينات قهوة لكل مطبخ.", "Mixers, ovens and coffee machines for every kitchen."),
    cta: L("تسوّق الأجهزة", "Shop appliances"),
    alt: L("عجّان كهربائي أخضر فاتح يخفق الكريمة في وعاء معدني", "A mint stand mixer whipping cream in a steel bowl"),
  },
  categories: { title: L("ماذا ستحضّر؟", "What are you making?") },
  products: { primary: { title: L("جديد المطبخ", "New on the counter") } },
  newsletter: { title: L("جهاز جديد وصل", "Just plugged in"), line: L("رسالة عند وصول أجهزة جديدة.", "A message when new appliances arrive.") },
  footer: { line: L("أجهزة المطبخ والقهوة والبيت.", "Kitchen, coffee and home appliances.") },
  about: {
    title: L("متجر أجهزة المطبخ", "A shop for kitchen machines"),
    line: L("خلاطات وأفران وماكينات قهوة.", "Mixers, ovens and coffee machines."),
    text: L(
      "نختار أجهزة المطبخ والبيت: من العجّان والخلاط إلى الفرن وماكينة القهوة والمكواة.\nتجد وصف كل جهاز وصوره في صفحته.",
      "We choose machines for the kitchen and the home, from stand mixers and blenders to ovens, coffee machines and irons.\nEach product's page has its photos and description.",
    ),
    alt: L("غلاية ومحمصة خبز على سطح خشبي بجوار النافذة", "A kettle and a toaster on a wooden counter by the window"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن جهاز أو عن طلبك.", "Ask us about an appliance or your order.") },
  faq: {
    line: L("اختيار الجهاز والطلب والتوصيل.", "Choosing, ordering and delivery."),
    items: [
      { question: L("كيف أختار الجهاز المناسب؟", "How do I choose the right one?"), answer: L("قِس المساحة المتاحة على سطح المطبخ، ثم قارن وصف الأجهزة في صفحاتها.", "Measure the free space on your counter, then compare the appliances on their pages.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-window"), custom: OWN.photos },
};

/** The newest five stand on the counter; the best sellers (`sold`) sit in the dials. No product is in two sections. */
export const DEMO = flagshipDemo({
  key: KEY,
  name: L("خلّاط", "Khallat"),
  description: L("أجهزة المطبخ والقهوة والبيت.", "Kitchen, coffee and home appliances."),
  categories: [
    ["mixers", "خلاطات وعجّانات", "Mixers and blenders", "steel-hand-blender"],
    ["cooking", "أفران وطهي", "Ovens and cooking", "countertop-electric-oven"],
    ["breakfast", "أجهزة الفطور", "Breakfast", "waffle-maker"],
    ["coffee", "ماكينات القهوة", "Coffee", "black-drip-coffee-maker"],
    ["home", "أجهزة المنزل", "For the home", "white-steam-iron"],
    ["care", "عناية شخصية", "Personal care", "pink-hair-dryer"],
  ],
  items: [
    ["terracotta-stand-mixer", "mixers", "عجّان أحمر بوعاء معدني", "Red stand mixer", 8900, "رأس قابل للرفع ووعاء معدني بمقبض تحكّم جانبي.", "A tilting head, a steel bowl and a side dial."],
    ["sage-stand-blender", "mixers", "خلاط أخضر بإبريق زجاجي", "Green glass-jug blender", 2450, "إبريق زجاجي بمقبض ومفتاح دوّار للسرعة.", "A glass jug with a handle and a speed dial."],
    ["white-air-fryer", "cooking", "قلّاية هوائية بيضاء", "White air fryer", 3900, "درج بمقبض ومفتاح دوّار للحرارة.", "A pull-out basket and a temperature dial."],
    ["slow-juicer", "mixers", "عصّارة بطيئة بيضاء", "White slow juicer", 4200, "فتحة علوية طويلة ومخرج أمامي للعصير.", "A tall feed tube and a front juice spout."],
    ["food-processor-white", "mixers", "محضّرة طعام بيضاء", "White food processor", 3100, "وعاء شفاف بمقبض وفتحة للإضافة.", "A clear bowl with a handle and a feed tube."],
    ["countertop-electric-oven", "cooking", "فرن كهربائي للسطح", "Countertop oven", 5200, "باب زجاجي وثلاثة مفاتيح دوّارة وشبكة داخلية.", "A glass door, three dials and a wire rack."],
    ["mint-stand-mixer", "mixers", "عجّان أخضر بوعاء معدني", "Mint stand mixer", 9400, "رأس قابل للرفع وسلك خفق ووعاء معدني بمقبض.", "A tilting head, a wire whisk and a steel bowl with a handle.", { featured: true }],
    ["cream-toaster", "breakfast", "محمصة خبز كريمية", "Cream toaster", 1650, "فتحتان ومفتاح دوّار لدرجة التحميص.", "Two slots and a browning dial."],
    ["waffle-maker", "breakfast", "جهاز وافل أسود", "Black waffle maker", 1350, "شكل دائري وغطاء بمقبض ولمبتا إشارة.", "A round lid with a handle and two signal lights."],
    ["egg-boiler", "breakfast", "سلّاقة بيض", "Egg boiler", 690, "غطاء شفاف ومكان لعدة بيضات.", "A clear lid over a tray for several eggs."],
    ["sandwich-maker", "breakfast", "محمصة ساندويتش حمراء", "Red sandwich maker", 1200, "مقبض عريض ومشبك إغلاق ولمبتا إشارة.", "A wide handle, a clip and two signal lights."],
    ["steel-electric-kettle", "breakfast", "غلاية كهربائية معدنية", "Steel electric kettle", 980, "معدن لامع ومقبض أسود وقاعدة منفصلة.", "Brushed steel, a black handle and a separate base."],
    ["multi-rice-cooker", "cooking", "طبّاخة أرز بيضاء", "White rice cooker", 1900, "غطاء بمقبض وزر واحد للطهي والتدفئة.", "A lid with a handle and one switch to cook or warm.", { sold: 98 }],
    ["steel-hand-blender", "mixers", "خلاط يدوي بملحقاته", "Hand blender set", 1750, "ذراع معدنية وسلك خفق ووعاء للفرم.", "A steel arm, a whisk and a chopping bowl.", { sold: 96 }],
    ["citrus-press", "mixers", "عصّارة حمضيات", "Citrus press", 1150, "قمع معدني ومخرج جانبي للعصير.", "A steel cone and a side spout.", { sold: 94 }],
    ["white-microwave", "cooking", "ميكروويف أبيض", "White microwave", 4300, "باب داكن ومفتاحان دوّاران.", "A dark door and two dials.", { sold: 92 }],
    ["pink-hair-dryer", "care", "مجفّف شعر وردي", "Pink hair dryer", 1300, "فوهة ضيقة وزران على المقبض.", "A narrow nozzle and two switches on the handle.", { sold: 90 }],
    ["personal-blender-bottle", "mixers", "خلاط صغير بزجاجة", "Small bottle blender", 1100, "قاعدة كريمية وزجاجة إضافية بغطاء.", "A cream base and a spare bottle with a lid.", { sold: 88 }],
    ["grey-beard-trimmer", "care", "ماكينة لحية رمادية", "Grey beard trimmer", 850, "مشط قابل للفك وزر تشغيل.", "A clip-off comb and a power button.", { sold: 86 }],
    ["white-electric-toothbrush", "care", "فرشاة أسنان كهربائية", "Electric toothbrush", 720, "مقبض أبيض بزر واحد وقاعدة شحن.", "A white handle with one button and a charging base.", { sold: 84 }],
    ["steel-espresso-machine", "coffee", "ماكينة إسبريسو معدنية", "Steel espresso machine", 12500, "ذراع للبن وعصا لتبخير الحليب.", "A portafilter and a milk steam wand."],
    ["white-milk-frother", "coffee", "خفّاقة حليب بيضاء", "White milk frother", 1450, "إبريق بمقبض وغطاء شفاف وزر واحد.", "A jug with a handle, a clear lid and one button."],
    ["steel-coffee-grinder", "coffee", "مطحنة بن معدنية", "Steel coffee grinder", 1800, "حجرة علوية شفافة ومفتاح للتشغيل.", "A clear hopper on top and a power switch."],
    ["black-drip-coffee-maker", "coffee", "ماكينة قهوة مقطّرة", "Drip coffee maker", 2100, "إبريق زجاجي بمقبض ولوح تسخين.", "A glass jug with a handle on a warming plate."],
    ["capsule-coffee-machine", "coffee", "ماكينة كبسولات سوداء", "Black capsule machine", 4600, "خزّان ماء خلفي ومكان للكوب.", "A water tank at the back and a cup stand."],
    ["steel-moka-pot", "coffee", "إبريق موكا معدني", "Steel moka pot", 780, "جسم بأضلاع ومقبض أسود.", "A faceted body with a black handle."],
    ["black-espresso-machine", "coffee", "ماكينة إسبريسو سوداء", "Black espresso machine", 9800, "ثلاثة أزرار وذراع للبن وعصا بخار.", "Three buttons, a portafilter and a steam wand."],
    ["burr-coffee-grinder-black", "coffee", "مطحنة بن سوداء", "Black burr grinder", 3300, "حجرة للحبوب ووعاء شفاف للبن المطحون.", "A bean hopper and a clear jar for the grounds."],
    ["white-steam-iron", "home", "مكواة بخار بيضاء", "White steam iron", 1250, "قاعدة مثقّبة وخزّان ماء شفاف.", "A steam soleplate and a clear water tank."],
    ["grey-garment-steamer", "home", "مكواة بخار يدوية", "Handheld steamer", 1400, "رأس عريض وخزّان ماء في القاعدة.", "A wide head and a water tank in the base."],
    ["white-stick-vacuum", "home", "مكنسة عمودية", "Stick vacuum", 5600, "عصا طويلة وفرشاة أرضية وحجرة شفافة.", "A long tube, a floor brush and a clear bin."],
    ["round-robot-vacuum", "home", "مكنسة روبوت", "Robot vacuum", 7900, "شكل دائري منخفض وفرشاتان جانبيتان.", "A low round body with two side brushes."],
    ["desk-fan", "home", "مروحة مكتب بيضاء", "White desk fan", 650, "رأس يُمال على قاعدة دائرية.", "A tilting head on a round base."],
    ["black-hair-straightener", "care", "مكواة شعر سوداء", "Black hair straightener", 990, "لوحان طويلان وسلك يدور.", "Two long plates and a swivel cord."],
  ],
});
