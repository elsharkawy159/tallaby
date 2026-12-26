/**
 * Halaba's demo sports shop and its own copy: balls, boots and running shoes,
 * match and training kit, weights, home training and running gear. Every line
 * names a product, its material or its use; no team, league or player, and no
 * claim about results. The copy never uses the theme's own name. Pictures:
 * `library-media/editions/halaba/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "halaba";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "products.button": L("كل المنتجات", "All products"),
    "track.heading": L("أحذية على خط البداية", "Shoes on the start line"),
    "track.button": L("كل الأحذية", "All shoes"),
    "kit.heading": L("ملابس المباراة والتمرين", "Match and training kit"),
    "kit.button": L("كل الملابس", "All clothing"),
    "court.heading": L("أوزان لكل مستوى", "Weights for every level"),
    "court.button": L("كل الأوزان", "All weights"),
    "court.image_alt": L("دمبل أسود سداسي بمقبض معدني", "A black hex dumbbell with a steel handle"),
    "board.heading": L("الأكثر مبيعًا", "Best sellers"),
    "board.button": L("كل المستلزمات", "All gear"),
    "board.image_alt": L("أقماع تدريب وواقيات ساق وقفازات حارس على العشب", "Training cones, shin guards and keeper gloves on the grass"),
    "newsletter.image_alt": L("ملعب كرة قدم ليلًا تحت الأضواء الكاشفة", "A football pitch at night under the floodlights"),
  },
  { "court.image": P("cut-dumbbell"), "board.image": P("scene-gear"), "newsletter.image": P("scene-stadium") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("كرات وأحذية وملابس رياضية وأوزان", "Balls, boots, sportswear and weights")],
  hero: {
    title: L("كرات وأحذية وأوزان حديد", "Balls, boots and weights"),
    line: L("مستلزمات كرة القدم والجري والتمرين.", "Gear for football, running and training."),
    cta: L("تسوّق المستلزمات", "Shop the gear"),
    alt: L("كرة قدم بيضاء وسوداء على نقطة منتصف الملعب", "A black and white football on the centre spot"),
  },
  categories: { title: L("من الكرة إلى الحديد", "From ball to dumbbell") },
  products: { primary: { title: L("عدّة اللاعب", "The player’s gear") } },
  newsletter: { title: L("جديد الملعب", "New on the pitch"), line: L("رسالة عند وصول كرات وأحذية وأوزان جديدة.", "A message when new balls, boots and weights arrive.") },
  footer: { line: L("كرات وأحذية وملابس رياضية وأوزان وأدوات تمرين.", "Balls, boots, sportswear, weights and training gear.") },
  about: {
    title: L("مستلزمات الملعب والتمرين", "Gear for the pitch and the gym"),
    line: L("كرات وأحذية وملابس وأوزان في متجر واحد.", "Balls, boots, clothing and weights in one shop."),
    text: L(
      "نبيع الكرات والأحذية والملابس الرياضية والأوزان وأدوات التمرين والجري.\nلكل منتج صفحة فيها خامته ومقاساته وسعره.",
      "We sell balls, boots, sportswear, weights, and gear for training and running.\nEvery product has a page with its material, sizes and price.",
    ),
    alt: L("أحذية كرة قدم على رفوف خشبية وقمصان خضراء وبيضاء معلّقة", "Football boots on wooden shelves beside green and white shirts on a rail"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن مقاس أو عن طلبك.", "Ask us about a size or your order.") },
  faq: {
    line: L("المقاسات والأرضيات والطلب.", "Sizes, surfaces and ordering."),
    items: [
      { question: L("أي حذاء يناسب أرضية الملعب؟", "Which boots suit which surface?"), answer: L("المسامير الطويلة للعشب الطبيعي، والقصيرة الكثيرة للعشب الصناعي، والنعل المستوي للصالات.", "Longer studs are for natural grass, many short studs for artificial turf, and a flat sole for indoor halls.") },
      { question: L("ما مقاس الكرة المناسب؟", "Which ball size do I need?"), answer: L("المقاس 5 للكبار، والمقاس 4 للأطفال ولكرة الصالات.", "Size 5 is for adults. Size 4 is for children and futsal.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-kit-room"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("حلبة", "Halaba"),
  description: L("كرات وأحذية وملابس رياضية وأوزان وأدوات تمرين.", "Balls, boots, sportswear, weights and training gear."),
  categories: [
    ["football", "كرة القدم", "Football", "white-match-football"],
    ["shoes", "أحذية", "Shoes", "black-firm-ground-boots"],
    ["kit", "ملابس رياضية", "Sportswear", "navy-green-collar-jersey"],
    ["weights", "أوزان", "Weights", "black-hex-dumbbells-pair"],
    ["training", "أدوات تمرين", "Training gear", "resistance-bands-set"],
    ["running", "معدات الجري", "Running gear", "hydration-running-vest"],
  ],
  // The first seven are the line-up, from the goalkeeper to the striker.
  items: [
    ["goalkeeper-gloves-pair", "football", "قفازات حارس مرمى", "Goalkeeper gloves", 540, "راحة لاتكس ورباط عند المعصم.", "Latex palms and a strap at the wrist.", { sold: 52 }],
    ["black-firm-ground-boots", "shoes", "حذاء كرة قدم أسود", "Black football boots", 1450, "جلد صناعي ومسامير للعشب الطبيعي.", "Synthetic leather with studs for natural grass.", { sold: 74 }],
    ["shin-guards-pair", "football", "واقيات ساق", "Shin guards", 280, "درع صلب بجورب عند الكاحل.", "A hard shell with an ankle sleeve."],
    ["insulated-sports-bottle", "running", "زجاجة ماء معدنية", "Steel water bottle", 390, "معدن بطبقتين وغطاء بمقبض.", "Double-walled steel with a carry lid.", { sold: 44 }],
    ["cast-iron-kettlebell", "weights", "كرة حديد بمقبض", "Kettlebell", 980, "حديد مصبوب بقاعدة مستوية.", "Cast iron with a flat base."],
    ["blue-road-running-shoe", "shoes", "حذاء جري أزرق", "Blue running shoe", 1890, "نسيج شبكي ونعل سميك للطرق.", "Mesh upper with a thick sole for roads."],
    ["white-match-football", "football", "كرة مباريات خضراء", "Green match ball", 620, "مقاس 5 بسطح من جلد صناعي.", "Size 5 with a synthetic leather cover.", { sold: 90 }],

    ["black-white-match-ball", "football", "كرة مباريات بيضاء وسوداء", "Black and white ball", 680, "مقاس 5 بقطع بيضاء وسوداء.", "Size 5 in black and white panels.", { featured: true }],
    ["futsal-low-bounce-ball", "football", "كرة صالات", "Futsal ball", 560, "مقاس 4 بارتداد منخفض.", "Size 4 with a low bounce.", { sold: 41 }],
    ["orange-training-football", "football", "كرة تدريب برتقالية", "Orange training ball", 430, "مقاس 5 بلون واضح على العشب.", "Size 5 in a colour that stands out on grass."],
    ["training-cones-stack", "football", "أقماع تدريب", "Training cones", 190, "أقماع مرنة منخفضة، قابلة للتكديس.", "Low, soft cones that stack.", { sold: 63 }],

    ["white-turf-boots", "shoes", "حذاء عشب صناعي أبيض", "White turf boots", 1290, "نعل بمسامير قصيرة كثيرة.", "A sole with many short studs."],
    ["indoor-futsal-shoes", "shoes", "حذاء صالات كحلي", "Navy indoor shoes", 1190, "نعل مطاطي مستوٍ للصالات.", "A flat rubber sole for indoor halls."],
    ["grey-trail-running-shoe", "shoes", "حذاء جري للطرق الوعرة", "Trail running shoe", 2150, "نعل بنتوءات عميقة ونسيج متين.", "Deep lugs and a tough mesh upper."],
    ["white-cushioned-running-shoe", "shoes", "حذاء جري أبيض", "White running shoe", 1980, "نسيج خفيف ونعل عالٍ.", "Light mesh on a high sole."],
    ["navy-orange-runner", "shoes", "حذاء جري كحلي وبرتقالي", "Navy and orange runner", 1750, "نسيج شبكي وكعب بلون مختلف.", "Mesh upper with a contrast heel."],
    ["black-mesh-runner", "shoes", "حذاء جري أسود", "Black mesh runner", 1320, "نسيج أسود ونعل أبيض خفيف.", "Black mesh on a light white sole."],

    ["navy-green-collar-jersey", "kit", "قميص كرة كحلي", "Navy football shirt", 420, "بوليستر خفيف وياقة خضراء.", "Light polyester with a green collar.", { sold: 58 }],
    ["lime-goalkeeper-jersey", "kit", "قميص حارس مرمى", "Goalkeeper shirt", 520, "كم طويل ومرفقان مبطّنان.", "Long sleeves with padded elbows."],
    ["navy-training-shorts", "kit", "شورت تدريب كحلي", "Navy training shorts", 310, "بوليستر برباط عند الخصر.", "Polyester with a drawstring waist."],
    ["peach-running-jacket", "kit", "جاكيت جري خفيف", "Light running jacket", 890, "قماش رقيق بغطاء رأس وسحّاب.", "Thin fabric with a hood and full zip."],
    ["black-track-pants", "kit", "بنطال رياضي أسود", "Black track pants", 560, "خطان أبيضان على الجانبين.", "White stripes down both sides."],
    ["plain-white-football-jersey", "kit", "قميص كرة أبيض", "White football shirt", 380, "بوليستر خفيف بياقة على شكل V.", "Light polyester with a V-neck."],
    ["black-zip-training-jacket", "kit", "جاكيت تدريب أسود", "Black training jacket", 780, "سحّاب بطوله وياقة عالية.", "A full zip and a high collar."],
    ["running-shorts-with-liner", "kit", "شورت جري أسود", "Black running shorts", 340, "طبقة خارجية خفيفة وبطانة.", "A light outer layer with a liner."],

    ["adjustable-dial-dumbbell", "weights", "دمبل بوزن متغيّر", "Adjustable dumbbell", 3400, "قرص لاختيار الوزن وقاعدة ثابتة.", "A dial to choose the weight, on its own stand.", { sold: 47 }],
    ["black-hex-dumbbells-pair", "weights", "زوج دمبل سداسي", "Hex dumbbell pair", 1450, "رؤوس مطاطية ومقبض معدني.", "Rubber heads on steel handles.", { sold: 55 }],
    ["adjustable-weight-bench", "weights", "مقعد أوزان", "Weight bench", 4200, "ظهر متعدد الزوايا وهيكل معدني.", "A back with several angles on a steel frame."],
    ["leather-lifting-belt", "weights", "حزام رفع أوزان", "Lifting belt", 690, "جلد بني عريض وإبزيم معدني.", "Wide brown leather with a metal buckle."],
    ["weightlifting-gloves", "weights", "قفازات أوزان", "Weightlifting gloves", 260, "راحة مبطّنة ورباط عند المعصم.", "Padded palms and a wrist strap."],
    ["doorway-pull-up-bar", "training", "عارضة باب للعقلة", "Doorway pull-up bar", 850, "تُثبَّت على إطار الباب، بمقابض مبطّنة.", "Fits a door frame, with padded grips."],

    ["resistance-bands-set", "training", "أحبال مقاومة ملونة", "Resistance tubes", 450, "خمسة أحبال ومقبضان.", "Five tubes and two handles.", { sold: 49 }],
    ["fabric-loop-bands", "training", "أربطة تمرين قماشية", "Fabric loop bands", 240, "ثلاثة أربطة بثلاث درجات شد.", "Three bands in three strengths."],
    ["textured-foam-roller", "training", "أسطوانة فوم", "Foam roller", 390, "فوم صلب بسطح محبّب.", "Firm foam with a textured surface."],
    ["massage-balls-set", "training", "كرتا تدليك", "Massage ball pair", 180, "كرة ملساء وكرة محببة.", "One smooth ball and one spiked."],
    ["folding-home-treadmill", "training", "جهاز مشي قابل للطي", "Folding treadmill", 15900, "سير مطاطي وشاشة وعجلات للنقل.", "A rubber belt, a screen and wheels to move it."],

    ["hydration-running-vest", "running", "سترة جري بزجاجتين", "Running vest", 1250, "جيوب أمامية وزجاجتان مرنتان.", "Front pockets with two soft bottles."],
    ["running-waist-belt", "running", "حزام خصر للجري", "Running belt", 220, "جيب بسحّاب للهاتف والمفاتيح.", "A zip pocket for a phone and keys."],
    ["soft-flask-handheld", "running", "زجاجة يد للجري", "Handheld flask", 290, "زجاجة مرنة بحزام لليد.", "A soft bottle with a hand strap."],
    ["phone-armband", "running", "حافظة هاتف للذراع", "Phone armband", 170, "نافذة شفافة وحزام قابل للضبط.", "A clear window and an adjustable strap."],
  ],
});
