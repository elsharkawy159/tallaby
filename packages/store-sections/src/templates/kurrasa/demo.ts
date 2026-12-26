/**
 * Kurrasa's demo shop and its own copy: bags, pens, notebooks, colours, desk
 * supplies and lunch boxes. Every line names products; no offer and no
 * promise. Pictures: `library-media/editions/kurrasa/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "kurrasa";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "hero.mark": L("حقيبة", "bag"),
    "notebooks.heading": L("دفتر لكل مادة", "A notebook per subject"),
    "notebooks.button": L("كل الدفاتر", "All notebooks"),
    "desk.heading": L("قائمة أدوات المكتب", "The desk checklist"),
    "desk.button": L("كل أدوات المكتب", "All desk supplies"),
    "desk.image_alt": L("مكتب خشبي عليه دفتر وأقلام وعلبة طعام أمام سبورة خضراء", "A wooden desk with a notebook, pencils and a lunch box in front of a green blackboard"),
    "lunch.heading": L("علب طعام وزجاجات", "Lunch boxes and bottles"),
    "lunch.button": L("كل علب الطعام", "All lunch boxes"),
    "colours.heading": L("ألوان للرسم والتلوين", "Colours to draw with"),
    "colours.button": L("كل الألوان", "All colours"),
  },
  { "desk.image": P("scene-desk") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("حقائب وأقلام ودفاتر وألوان وأدوات مكتبية", "Bags, pens, notebooks, colours and desk supplies")],
  hero: {
    title: L("املأ حقيبة المدرسة", "Fill the school bag"),
    line: L("أقلام ودفاتر وألوان وعلب طعام، وحقائب تتسع لها.", "Pens, notebooks, colours and lunch boxes, and bags to carry them."),
    cta: L("تسوّق الأدوات", "Shop the supplies"),
    alt: L("حقيبة ظهر زرقاء مفتوحة تخرج منها دفاتر وأقلام ملونة ومسطرة", "An open blue backpack with notebooks, coloured pencils and a ruler coming out of it"),
  },
  categories: { title: L("جدول أدوات المدرسة", "The school supplies timetable") },
  products: { primary: { title: L("افتح المقلمة", "Open the pencil case") } },
  newsletter: { title: L("جديد الأدوات المدرسية", "New school supplies"), line: L("رسالة عند إضافة دفاتر أو أقلام أو حقائب جديدة.", "A message when new notebooks, pens or bags are added.") },
  footer: { line: L("حقائب وأقلام ودفاتر وألوان وأدوات للمدرسة والمكتب.", "Bags, pens, notebooks, colours and supplies for school and office.") },
  about: {
    title: L("أدوات المدرسة والمكتب", "School and office supplies"),
    line: L("دفاتر وأقلام وحقائب وألوان.", "Notebooks, pens, bags and colours."),
    text: L(
      "نبيع الأدوات المدرسية والمكتبية: حقائب الظهر والأقلام والدفاتر والألوان وعلب الطعام.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell school and office supplies: backpacks, pens, notebooks, colours and lunch boxes.\nEach product has a page with its description and price.",
    ),
    alt: L("رفوف عليها دفاتر زرقاء وأقلام صفراء بجوار سبورة", "Shelves of blue notebooks and yellow pencils beside a blackboard"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("الدفاتر والحقائب والطلب.", "Notebooks, bags and ordering."),
    items: [
      { question: L("كيف أعرف عدد أوراق الدفتر؟", "How many sheets does a notebook have?"), answer: L("راجع وصف الدفتر في صفحته، أو اسألنا عنه قبل الطلب.", "Check the notebook's description on its page, or ask us before you order.") },
      { question: L("هل تأتي الحقيبة بما يظهر داخلها؟", "Does the bag come with what is inside it?"), answer: L("الأدوات داخل الحقيبة للعرض فقط، وتُباع الحقيبة فارغة.", "The supplies inside are for display only. The bag is sold empty.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-shelves"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("كرّاسة", "Kurrasa"),
  description: L("حقائب وأقلام ودفاتر وألوان وأدوات للمدرسة والمكتب.", "Bags, pens, notebooks, colours and supplies for school and office."),
  categories: [
    ["bags", "حقائب ظهر", "Backpacks", "grey-everyday-backpack"],
    ["pens", "أقلام ومقلمات", "Pens and cases", "blue-zip-school-pencil-case"],
    ["notebooks", "دفاتر", "Notebooks", "blue-sketchbook"],
    ["colours", "ألوان ورسم", "Colours and art", "watercolor-pan-tin"],
    ["desk", "أدوات المكتب", "Desk supplies", "calculator"],
    ["lunch", "علب الطعام", "Lunch boxes", "bento-lunch-box"],
  ],
  // Newest first: the first eight lie in the open pencil case.
  items: [
    ["highlighters-set", "pens", "خمسة أقلام تظليل", "Five highlighters", 95, "أقلام تظليل بخمسة ألوان وأغطية سوداء.", "Highlighters in five colours with black caps."],
    ["school-glue-scissors", "pens", "مقص وأصبع لاصق", "Scissors and glue stick", 60, "مقص بمقبض أزرق مع أصبع لاصق أبيض.", "Scissors with blue handles and a white glue stick."],
    ["yellow-pencils-set", "pens", "ستة أقلام رصاص", "Six pencils", 45, "أقلام رصاص صفراء بممحاة في طرفها.", "Yellow pencils with an eraser on the end."],
    ["school-eraser-sharpener-pair", "pens", "ممحاتان ومبراة", "Erasers and sharpener", 30, "ممحاتان ورديتان ومبراة معدنية.", "Two pink erasers and a metal sharpener."],
    ["ballpoint-pens", "pens", "ثلاثة أقلام حبر جاف", "Three ballpoint pens", 40, "أقلام زرقاء وحمراء وخضراء بمقبض مطاطي.", "Blue, red and green pens with rubber grips."],
    ["compass-set", "pens", "علبة هندسة معدنية", "Metal geometry set", 130, "فرجار ومثلثات ومسطرة في علبة معدنية.", "A compass, set squares and a ruler in a metal tin."],
    ["fountain-pen", "pens", "قلم حبر سائل", "Fountain pen", 420, "قلم أسود بريشة وحلقات ذهبية اللون.", "A black pen with a gold-coloured nib and rings."],
    ["plain-ruler-set", "pens", "طقم مساطر شفاف", "Clear ruler set", 55, "مسطرة ومثلث ومنقلة.", "A ruler, a set square and a protractor."],
    ["blue-zip-school-pencil-case", "pens", "مقلمة قماش زرقاء", "Blue fabric pencil case", 110, "مقلمة بسحّاب وقاعدة عريضة.", "A zip pencil case with a wide base."],
    ["hard-pencil-box", "pens", "مقلمة صلبة صفراء", "Yellow hard pencil box", 85, "علبة أقلام بدرجين وغطاء يُغلق بمشبك.", "A two-level pencil box with a clip lid.", { sold: 40 }],
    ["plain-spiral-notebooks", "notebooks", "ثلاثة دفاتر سلك", "Three spiral notebooks", 120, "دفاتر بأغلفة زرقاء وصفراء ووردية.", "Notebooks with blue, yellow and pink covers."],
    ["kraft-exercise-books", "notebooks", "ستة دفاتر بغلاف بنّي", "Six brown exercise books", 90, "دفاتر خفيفة بغلاف من الورق البنّي.", "Light exercise books with brown paper covers."],
    ["drawing-sketchbook", "notebooks", "كراسة رسم سوداء", "Black sketchbook", 160, "كراسة رسم بغلاف صلب أسود.", "A sketchbook with a hard black cover."],
    ["leather-notebook", "notebooks", "دفتر بنّي برباط مطاطي", "Brown banded notebook", 280, "دفتر بغلاف بنّي ورباط يغلقه.", "A notebook with a brown cover and a closing band."],
    ["blue-sketchbook", "notebooks", "دفتر أزرق بغلاف صلب", "Blue hardcover notebook", 145, "دفتر بغلاف أزرق ورباط أسود.", "A notebook with a blue cover and a black band."],
    ["ring-binder", "desk", "ملفّان بحلقات", "Two ring binders", 170, "ملفان عريضان، أزرق وأصفر.", "Two wide binders, blue and yellow."],
    ["sticky-notes", "desk", "أوراق ملاحظات لاصقة", "Sticky notes", 50, "أربع كتل أوراق بأربعة ألوان.", "Four pads in four colours."],
    ["desk-organiser", "desk", "منظّم مكتب أبيض", "White desk organiser", 190, "منظّم بأربع خانات للأقلام والأدوات.", "An organiser with four sections for pens and tools."],
    ["calculator", "desk", "آلة حاسبة خضراء", "Green calculator", 220, "آلة حاسبة بأزرار كبيرة وشاشة عريضة.", "A calculator with large keys and a wide screen."],
    ["paper-clips", "desk", "مشابك ورق ملونة", "Coloured paper clips", 25, "مشابك معدنية بستة ألوان.", "Metal clips in six colours."],
    ["kraft-file-folders", "desk", "ملفات ورقية بنّية", "Brown paper folders", 70, "ملفات بلسان علوي لكتابة العنوان.", "Folders with a tab for the title."],
    ["bento-lunch-box", "lunch", "علبة طعام وردية", "Pink lunch box", 180, "علبة بثلاثة أقسام منفصلة.", "A box with three separate sections."],
    ["kids-water-bottle", "lunch", "زجاجة ماء بصاروخ", "Rocket water bottle", 210, "زجاجة زرقاء بمصاصة وغطاء يُفتح للأعلى.", "A blue bottle with a straw and a flip-up lid.", { sold: 30 }],
    ["insulated-lunch-bag", "lunch", "حقيبة طعام خضراء", "Green lunch bag", 240, "حقيبة مبطّنة بسحّاب ومقبض.", "A padded bag with a zip and a handle."],
    ["snack-containers-set", "lunch", "ثلاث علب للوجبات", "Three snack containers", 135, "علب مستديرة بأغطية محكمة.", "Round containers with clip-on lids."],
    ["wax-crayons-set", "colours", "اثنا عشر لونًا شمعيًا", "Twelve wax crayons", 65, "ألوان شمعية بأطراف مدببة.", "Wax crayons with pointed tips."],
    ["gouache-jar-set", "colours", "ستة ألوان في عبوات", "Six jars of paint", 175, "ألوان مائية معتمة في عبوات صغيرة بأغطية بيضاء.", "Opaque water-based paint in small jars with white lids."],
    ["school-colour-pencils-tin", "colours", "علبة أقلام تلوين", "Tin of colouring pencils", 230, "أقلام تلوين مرتبة في علبة معدنية.", "Colouring pencils in a metal tin."],
    ["coloured-paper-pack", "colours", "ورق ملون للأشغال", "Coloured craft paper", 75, "أوراق بألوان متدرجة للقص واللصق.", "Sheets in many colours for cutting and gluing."],
    ["brush-marker-set", "colours", "أقلام تلوين برأسين", "Double-ended markers", 260, "أقلام بطرف رفيع وطرف عريض.", "Markers with a thin end and a wide end."],
    ["watercolor-pan-tin", "colours", "ألوان مائية في علبة", "Watercolour tin", 150, "أقراص ألوان مائية في علبة بيضاء.", "Watercolour pans in a white tin."],
    ["colouring-book", "colours", "كتاب تلوين", "Colouring book", 55, "رسومات كبيرة بخطوط واضحة.", "Large drawings with clear lines."],
    ["sand-kids-school-backpack", "bags", "حقيبة ظهر بلون الرمل", "Sand backpack", 650, "حقيبة بجيب أمامي وجيبين جانبيين.", "A bag with a front pocket and two side pockets.", { sold: 50 }],
    ["grey-everyday-backpack", "bags", "حقيبة ظهر رمادية", "Grey backpack", 720, "حقيبة بقسم واسع وجيب أمامي.", "A bag with a large main section and a front pocket."],
    ["black-laptop-backpack", "bags", "حقيبة ظهر سوداء", "Black backpack", 890, "حقيبة سوداء بجيوب أمامية وجانبية.", "A black bag with front and side pockets.", { sold: 20 }],
    ["blue-backpack", "bags", "حقيبة ظهر زرقاء", "Blue backpack", 690, "حقيبة مدرسية بجيب أمامي وجيبين من الشبك، وتُباع فارغة.", "A school bag with a front pocket and two mesh pockets, sold empty.", { featured: true }],
  ],
});
