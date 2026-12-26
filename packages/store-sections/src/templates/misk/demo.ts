/**
 * Misk's demo perfume shop and its own copy: perfumes, oud and incense, musk
 * and oils, gift sets. Lines name the scent, the bottle and what is in it;
 * nothing about bodies or how long a scent lasts, no offer, no promise.
 * Pictures: `library-media/editions/misk/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "misk";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "gallery.heading": L("تحت الضوء", "In the light"),
    "gallery.button": L("كل العطور", "All perfumes"),
    "warm.heading": L("عطور دافئة", "Warm scents"),
    "warm.image_alt": L("ثلاث زجاجات عطر داكنة على رخام أمام ظل نافذة", "Three dark perfume bottles on marble in window light"),
    "oud.heading": L("عود وبخور", "Oud and incense"),
    "oud.button": L("كل العود والبخور", "All oud and incense"),
    "oud.image_alt": L("قطع خشب عود يتصاعد منها الدخان", "Pieces of oud wood with rising smoke"),
  },
  { "warm.image": P("scene-tile-1"), "oud.image": P("cut-oud"), "newsletter.image": P("scene-banner") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("عطور وعود وبخور وزيوت عطرية وأطقم هدايا", "Perfume, oud, incense, scented oils and gift sets")],
  hero: {
    title: L("عنبر وكريستال", "Amber in crystal"),
    line: L("عطور بالعنبر والورد والعود، في زجاجات تلتقط الضوء.", "Amber, rose and oud perfumes in bottles that catch the light."),
    cta: L("اكتشف العطور", "See the perfumes"),
    alt: L("زجاجة عطر كهرمانية من الكريستال بغطاء ذهبي", "An amber crystal perfume bottle with a gold cap"),
  },
  categories: { title: L("اختر عطرك", "Choose your scent") },
  products: { primary: { title: L("هرم العطور", "The scent pyramid") } },
  newsletter: { title: L("عطر جديد يصل", "A new scent arrives"), line: L("رسالة عند وصول عطر أو بخور جديد.", "A message when a new perfume or incense arrives.") },
  footer: { line: L("عطور وعود وبخور وزيوت عطرية وأطقم هدايا.", "Perfume, oud, incense, scented oils and gift sets.") },
  about: {
    title: L("عطور وعود وبخور", "Perfume, oud and incense"),
    line: L("من زجاجة العطر إلى المبخرة.", "From the bottle to the burner."),
    text: L(
      "نبيع العطور والعود والبخور والزيوت العطرية وأطقم الهدايا.\nتجد حجم كل عطر ومكوّناته العطرية في صفحته.",
      "We sell perfume, oud, incense, scented oils and gift sets.\nEach perfume lists its size and its notes on its own page.",
    ),
    alt: L("رفوف خشبية عليها زجاجات زيوت عطرية", "Wooden shelves lined with bottles of scented oil"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن عطر أو عن طلبك.", "Ask us about a perfume or your order.") },
  faq: {
    line: L("الأحجام والمكوّنات والطلب.", "Sizes, notes and ordering."),
    items: [
      { question: L("أين أجد مكوّنات العطر؟", "Where are a perfume's notes?"), answer: L("افتح صفحة العطر لتقرأ مكوّناته العطرية وحجم الزجاجة.", "Open the perfume's page to read its notes and the bottle size.") },
      { question: L("ما الفرق بين العطر والزيت العطري؟", "What is the difference between perfume and scented oil?"), answer: L("العطر سائل يُرش، والزيت العطري أكثر تركيزًا ويوضع بكمية قليلة.", "Perfume is a spray; scented oil is more concentrated and used in small drops.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-story"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("مسك", "Misk"),
  description: L("عطور وعود وبخور وزيوت عطرية وأطقم هدايا.", "Perfume, oud, incense, scented oils and gift sets."),
  categories: [
    ["women", "عطور نسائية", "Women", "rose-round-perfume"],
    ["men", "عطور رجالية", "Men", "dark-oud-perfume"],
    ["oud", "عود وبخور", "Oud and incense", "bakhoor-tin"],
    ["musk", "مسك وزيوت", "Musk and oils", "oud-oil-vial"],
    ["gifts", "أطقم هدايا", "Gift sets", "perfume-gift-box"],
  ],
  items: [
    ["amber-square-perfume", "men", "عطر العنبر", "Amber perfume", 1450, "عنبر وفانيليا وخشب الصندل، 100 مل.", "Amber, vanilla and sandalwood, 100 ml.", { sold: 80 }],
    ["rose-round-perfume", "women", "عطر الورد", "Rose perfume", 1280, "ورد وفاوانيا ومسك أبيض، 75 مل.", "Rose, peony and white musk, 75 ml."],
    ["dark-oud-perfume", "men", "عطر العود", "Oud perfume", 1890, "عود وجلد وفلفل أسود، 100 مل.", "Oud, leather and black pepper, 100 ml.", { sold: 95 }],
    ["musk-roll-on-oil", "musk", "زيت المسك", "Musk oil", 320, "زيت مسك أبيض في زجاجة رول، 10 مل.", "White musk oil in a roll-on bottle, 10 ml."],
    ["oud-oil-vial", "musk", "دهن العود", "Oud oil", 2400, "دهن عود مركّز في زجاجة مضلّعة، 12 مل.", "Concentrated oud oil in a cut-glass bottle, 12 ml.", { sold: 70 }],
    ["bakhoor-tin", "oud", "بخور العود", "Oud bakhoor", 460, "قطع بخور معطّرة في علبة معدنية، 50 جم.", "Scented wood chips in a metal tin, 50 g."],
    ["clear-cylinder-perfume", "men", "عطر الليمون والأرز", "Citrus and cedar", 980, "ليمون وبرغموت وخشب الأرز، 100 مل.", "Lemon, bergamot and cedarwood, 100 ml."],
    ["perfume-gift-box", "gifts", "علبة عطرين", "Two-perfume box", 2150, "عطر عنبر وعطر ورد في علبة واحدة.", "An amber and a rose perfume in one box."],
    ["crystal-amber-perfume", "women", "عطر الكريستال", "Crystal perfume", 3200, "عنبر وزعفران وورد في زجاجة كريستال، 100 مل.", "Amber, saffron and rose in a crystal bottle, 100 ml.", { featured: true }],
    ["body-mist-spray", "women", "رذاذ الخوخ والياسمين", "Peach and jasmine mist", 390, "رذاذ خفيف بالخوخ والياسمين، 200 مل.", "A light mist of peach and jasmine, 200 ml."],
    ["attar-oil-set", "musk", "ثلاثة زيوت عطرية", "Three scented oils", 1150, "زيوت العنبر والورد والمسك على حامل خشبي.", "Amber, rose and musk oils on a wooden stand.", { sold: 60 }],
    ["oud-wood-chips", "oud", "خشب العود", "Oud wood", 1750, "قطع خشب عود للتبخير، 25 جم.", "Oud wood pieces for burning, 25 g."],
    ["brass-incense-burner", "gifts", "طقم المبخرة النحاسية", "Brass burner set", 1980, "مبخرة نحاسية مزخرفة وثلاثة عطور صغيرة.", "An openwork brass burner and three small perfumes."],
    ["wood-incense-burner", "oud", "مبخرة خشبية وعطور", "Wooden burner set", 1690, "مبخرة من الخشب والنحاس وثلاثة عطور صغيرة.", "A wood and brass burner with three small perfumes."],
    ["body-splash-bottle", "men", "كولونيا زرقاء", "Blue cologne", 280, "كولونيا بالنعناع والحمضيات، 250 مل.", "A cologne of mint and citrus, 250 ml."],
  ],
});
