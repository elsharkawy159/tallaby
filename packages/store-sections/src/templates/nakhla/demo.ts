/**
 * Nakhla's demo market and its own copy: dates, nuts, seeds, dried fruit, honey
 * and tahini, gift boxes. No origin, harvest or weight is claimed, and the copy
 * never says the theme's own name. The first nine products fill the bins, so
 * they are heaps in nine colours. Pictures: `library-media/editions/nakhla/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "nakhla";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "packets.heading": L("لوز وفستق وكاجو", "Almonds, pistachios, cashews"),
    "packets.button": L("كل المكسرات", "All nuts"),
    "packets.image_alt": L("مغرفة نحاسية اللون يتساقط منها اللوز والكاجو والفستق", "A brass-coloured scoop spilling almonds, cashews and pistachios"),
    "crates.heading": L("عجوة وسيوي وبرحي", "Ajwa, Siwi and Barhi"),
    "crates.button": L("كل التمور", "All dates"),
    "mat.heading": L("مشمش وتين ومانجو", "Apricots, figs, mango"),
    "mat.button": L("كل الفواكه المجففة", "All dried fruit"),
    "boxes.heading": L("علب تمر ومكسرات", "Boxes of dates and nuts"),
    "boxes.button": L("كل العلب", "All boxes"),
    "newsletter.image_alt": L("أكياس مفتوحة من اللوز والتمر والفستق على الرمل تحت سماء زرقاء", "Open sacks of almonds, dates and pistachios on sand under a blue sky"),
  },
  { "packets.image": P("cut-scoop"), "newsletter.image": P("scene-morning") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("تمور ومكسرات وبذور وفواكه مجففة وعسل", "Dates, nuts, seeds, dried fruit and honey")],
  hero: {
    title: L("تمر يلمع كالعسل", "Glossy as honey"),
    line: L("تمور طرية وجافة، ومكسرات نيئة ومحمصة، وفواكه مجففة.", "Soft and dry dates, raw and roasted nuts, and dried fruit."),
    cta: L("تسوّق التمور", "Shop dates"),
    alt: L("سلة من الخوص مملوءة بالتمر وخلفها سعفة خضراء", "A plaited basket full of dates with a green palm leaf behind it"),
  },
  categories: { title: L("أكياس مفتوحة", "Open sacks") },
  products: { primary: { title: L("املأ المغرفة", "Fill the scoop") } },
  newsletter: { title: L("صنف جديد في السوق", "New at the market"), line: L("رسالة عند وصول تمور ومكسرات جديدة.", "A message when new dates and nuts arrive.") },
  footer: { line: L("تمور ومكسرات وبذور وفواكه مجففة.", "Dates, nuts, seeds and dried fruit.") },
  about: {
    title: L("تمور ومكسرات", "Dates and nuts"),
    line: L("من العجوة إلى الفستق.", "From Ajwa dates to pistachios."),
    text: L(
      "نبيع التمور بأنواعها، والمكسرات النيئة والمحمصة، والبذور والفواكه المجففة، ومعها العسل والطحينة وعلب الهدايا.\nلكل صنف صفحة فيها صورته ووصفه وسعره.",
      "We sell many kinds of dates, raw and roasted nuts, seeds and dried fruit, with honey, tahini and gift boxes beside them.\nEvery item has a page with its photo, its description and its price.",
    ),
    alt: L("صندوق خشبي من التمر تحت النخيل", "A wooden crate of dates under palm trees"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن صنف أو عن طلبك.", "Ask us about an item or your order.") },
  faq: {
    line: L("التمور والمكسرات والطلب.", "Dates, nuts and ordering."),
    items: [
      { question: L("كيف أحفظ التمر؟", "How do I store dates?"), answer: L("احفظه في علبة محكمة في مكان بارد، والتمر الطري في الثلاجة.", "Keep them in a closed box in a cool place, and soft dates in the fridge.") },
      { question: L("كيف أحفظ المكسرات؟", "How do I store nuts?"), answer: L("احفظها في وعاء مغلق بعيدًا عن الحرارة والضوء والرطوبة.", "Keep them in a closed jar, away from heat, light and damp.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-story"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("نخلة", "Nakhla"),
  description: L("تمور ومكسرات وبذور وفواكه مجففة.", "Dates, nuts, seeds and dried fruit."),
  categories: [
    ["dates", "تمور", "Dates", "siwi-dates"],
    ["nuts", "مكسرات", "Nuts", "raw-almonds"],
    ["seeds", "بذور", "Seeds", "pumpkin-seeds"],
    ["dried-fruit", "فواكه مجففة", "Dried fruit", "dried-apricots"],
    ["honey", "عسل وطحينة", "Honey and tahini", "honey-close"],
    ["gift-boxes", "علب هدايا", "Gift boxes", "gift-nuts-round"],
  ],
  items: [
    ["dried-apricots", "dried-fruit", "مشمش مجفف", "Dried apricots", 320, "حبات كاملة طرية بلون برتقالي.", "Whole, soft and bright orange."],
    ["pumpkin-seeds", "seeds", "بذور قرع مقشّرة", "Pumpkin seeds", 290, "بذور خضراء بدون قشر.", "Green seeds without their shells.", { sold: 41 }],
    ["ajwa-dates", "dates", "تمر عجوة", "Ajwa dates", 450, "حبات داكنة طرية مستديرة.", "Dark, soft and round.", { sold: 48 }],
    ["white-melon-seeds-lib", "seeds", "بذور بطيخ بيضاء", "White melon seeds", 180, "بذور بيضاء محمصة بقشرها.", "White seeds, roasted in their shells."],
    ["raw-almonds", "nuts", "لوز نيّئ", "Raw almonds", 480, "حبات كاملة بقشرتها البنية.", "Whole almonds in their brown skins.", { sold: 47 }],
    ["barhi-dates", "dates", "تمر برحي", "Barhi dates", 160, "حبات صفراء ذهبية مقرمشة.", "Golden yellow and crisp."],
    ["siwi-dates", "dates", "تمر سيوي", "Siwi dates", 140, "تمر طري بلون الكراميل.", "Soft dates the colour of caramel.", { sold: 46, featured: true }],
    ["prunes", "dried-fruit", "برقوق مجفف", "Prunes", 260, "حبات طرية لامعة داكنة.", "Soft, dark and glossy."],
    ["roasted-cashews", "nuts", "كاجو محمص", "Roasted cashews", 560, "حبات كاملة ذهبية ومملحة.", "Whole, golden and salted.", { sold: 45 }],

    ["medjool-dates", "dates", "تمر مجدول ومكسرات", "Medjool dates and nuts", 420, "علبة تمر مجدول، ومعها تمر ولوز وجوز وفستق وكاجو.", "A box of Medjool dates, with dates, almonds, walnuts, pistachios and cashews beside it."],
    ["stuffed-dates-almond", "dates", "تمر محشو باللوز", "Almond-stuffed dates", 270, "في كل تمرة حبة لوز كاملة.", "A whole almond in every date.", { sold: 44 }],
    ["salted-pistachios", "nuts", "فستق مملح", "Salted pistachios", 640, "فستق محمص بقشره في برطمان.", "Roasted in the shell, in a jar."],
    ["hazelnuts-roasted", "nuts", "بندق محمص", "Roasted hazelnuts", 540, "حبات مستديرة محمصة.", "Round nuts, roasted."],
    ["pecans", "nuts", "بيكان", "Pecans", 720, "أنصاف كبيرة مقشّرة.", "Large shelled halves."],
    ["macadamia", "nuts", "مكاديميا", "Macadamia nuts", 890, "حبات كاملة فاتحة اللون.", "Whole and pale."],
    ["walnuts-in-shell", "nuts", "جوز بقشره وتمر", "Walnuts in shell with dates", 380, "جوز كامل بقشره مع حبات تمر.", "Whole walnuts in their shells with dates."],
    ["roasted-peanuts-soudani", "nuts", "فول سوداني وتمر", "Peanuts and dates", 150, "فول سوداني محمص بقشره مع تمر.", "Peanuts roasted in the shell, with dates."],
    ["mixed-nuts-jar", "nuts", "برطمان مكسرات وتمر", "Jar of nuts and dates", 390, "لوز وكاجو وجوز وفستق وتمر.", "Almonds, cashews, walnuts, pistachios and dates."],

    ["sunflower-seeds", "seeds", "بذور عباد الشمس", "Sunflower seeds", 110, "بذور مخططة بقشرها.", "Striped seeds in their shells."],
    ["roasted-chickpeas", "seeds", "حمص محمص", "Roasted chickpeas", 95, "حبات ذهبية مقرمشة.", "Golden and crunchy."],

    ["dried-mango", "dried-fruit", "مانجو مجففة", "Dried mango", 310, "شرائح برتقالية طرية.", "Soft orange slices."],
    ["dried-figs-raisins", "dried-fruit", "تين وزبيب", "Figs and raisins", 280, "تين مجفف وزبيب ذهبي.", "Dried figs and golden raisins."],
    ["qamar-el-din-sheet", "dried-fruit", "قمر الدين", "Apricot leather", 190, "لوح رقيق مطوي من المشمش المجفف.", "A thin, folded sheet of dried apricot."],

    ["clover-honey-jar", "honey", "عسل برسيم", "Clover honey", 240, "عسل ذهبي في برطمان زجاجي.", "Golden honey in a glass jar."],
    ["black-honey-jar", "honey", "عسل أسود", "Cane molasses", 85, "عسل قصب داكن وكثيف.", "Dark, thick sugar cane syrup."],
    ["tahini-jar", "honey", "طحينة", "Tahini", 120, "سمسم مطحون ناعم.", "Sesame, ground smooth."],

    ["gift-dates-wood", "gift-boxes", "علبة تمر خشبية", "Wooden box of dates", 650, "صفوف من التمر في علبة خشب.", "Rows of dates in a wooden box."],
    ["gift-nuts-round", "gift-boxes", "علبة مكسرات مستديرة", "Round box of nuts", 580, "لوز وفستق وكاجو وبندق.", "Almonds, pistachios, cashews and hazelnuts.", { sold: 43 }],
    ["ramadan-yameesh-box", "gift-boxes", "علبة ياميش", "Dried fruit and nut box", 490, "تمر ومكسرات وزبيب ومشمش في أربعة أقسام.", "Dates, nuts, raisins and apricots in four parts."],
    ["gift-basket", "gift-boxes", "سلة تمر ومكسرات", "Basket of dates and nuts", 720, "سلة خوص صغيرة بشريط برتقالي.", "A small palm-leaf basket with an orange ribbon."],
    ["gift-trio-jars", "gift-boxes", "ثلاثة برطمانات مكسرات", "Three jars of nuts", 530, "لوز وكاجو وفستق.", "Almonds, cashews and pistachios."],
  ],
});
