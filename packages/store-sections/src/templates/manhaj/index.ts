/**
 * Manhaj (`manhaj`, «منهج», a syllabus): a landing theme that sells one
 * recorded course, spreadsheets from zero (ROADMAP F-161). Built, not
 * released. The page reads like the course: its modules first, then what the
 * learner makes, then the price as an itemised list.
 *
 * Indigo `#23307a` carries every buy button and the closing call; pale
 * `#e6eafb` shelf; green `#1f8a5b` only in the drawings. Changa over Cairo.
 */
import { L } from "../../designs/_kit";
import { atBuy, digitalLanding, landingFolder, questions, rows } from "../_digital-landing";
import { digitalDemo } from "../_digital-store";
import { faq } from "../kit/sections/faq";
import { features } from "../kit/sections/features";
import { imageRows } from "../kit/sections/image-rows";
import { landingBuy } from "../kit/sections/landing-buy";
import { landingClosing } from "../kit/sections/landing-closing";
import { landingHero } from "../kit/sections/landing-hero";
import { landingReviews } from "../kit/sections/landing-reviews";
import { newsletter } from "../kit/sections/newsletter";

const KEY = "manhaj";

export const MANHAJ = digitalLanding({
  key: KEY,
  name: L("منهج", "Manhaj"),
  description: L(
    "صفحة هبوط لدورة مسجّلة واحدة: وحدات الدورة أولًا، ثم ما ينفّذه المتعلّم، ثم السعر في قائمة تفصيلية.",
    "A landing page for one recorded course: its modules first, then what the learner makes, then the price as an itemised list.",
  ),
  style: ["bold", "classic"],
  sortOrder: 1910,
  palette: ["#23307a", "#e6eafb", "#ffffff", "#1f8a5b"],
  colors: { primary: "#23307a", secondary: "#e6eafb", background: "#ffffff", foreground: "#151a38", muted: "#4f5674", border: "#cdd4f0", accent: "#1f8a5b" },
  fonts: { heading: "Changa", body: "Cairo" },
  radius: 8,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "cover", background: "#e6eafb", padding: 0 },
  motionLevel: "refined",
  productPage: { thumbs: "bottom", surface: "card", band: "shelf" },
  card: "framed",
  header: "bar",
  footer: "columns",
  demo: digitalDemo({
    folder: landingFolder(KEY),
    name: L("منهج", "Manhaj"),
    description: L("دورات مسجّلة في جداول البيانات.", "Recorded spreadsheet courses."),
    categories: [["courses", "الدورات", "Courses"], ["files", "ملفات التدريب", "Practice files"]],
    items: [
      ["spreadsheets-course", "courses", "دورة جداول البيانات من الصفر", "Spreadsheets from zero", 690, "أربعة وعشرون درسًا مسجّلًا مع ملفات التدريب والحلول.", "Twenty-four recorded lessons with practice files and solutions."],
      ["dashboards-course", "courses", "دورة لوحات المتابعة", "Dashboards course", 590, "دروس في عرض الأرقام على صفحة واحدة.", "Lessons on showing figures on a single page."],
      ["formulas-sheet", "files", "ملخّص المعادلات", "Formula sheet", 90, "أربع صفحات PDF للمعادلات الأكثر استخدامًا.", "Four PDF pages of the most used formulas."],
      ["exercise-pack", "files", "مجموعة تمارين", "Exercise pack", 150, "ثلاثون تمرينًا مع ملفات الحل.", "Thirty exercises with solution files."],
    ],
  }),
  copy: {
    announcement: L("دروس مسجّلة وملفات تدريب للتحميل", "Recorded lessons and practice files to download"),
    hero: { title: L("من أول خانة إلى التقرير", "From first cell to full report"), line: L("دورة مسجّلة في جداول البيانات للمبتدئين. تشاهد الدرس، ثم تطبّقه على ملف جاهز.", "A recorded spreadsheet course for beginners. Watch a lesson, then try it on a ready file.") },
    newsletter: { title: L("دروس جديدة في بريدك", "New lessons in your inbox"), line: L("رسالة عند إضافة دورة أو ملف تدريب.", "A message when a course or practice file is added.") },
    footer: L("دورات مسجّلة في جداول البيانات للمبتدئين.", "Recorded spreadsheet courses for beginners."),
    about: {
      title: L("تعلّم بالتطبيق", "Learn by doing"),
      line: L("درس قصير، ثم ملف تعمل عليه.", "A short lesson, then a file to work on."),
      text: L("نقدّم دورات مسجّلة في جداول البيانات، مقسّمة إلى دروس قصيرة ومعها ملفات للتدريب.\nوتجد قائمة الدروس كاملة في صفحة كل دورة.", "We offer recorded spreadsheet courses, split into short lessons with files to practise on.\nEach course's page has its full list of lessons."),
    },
    aboutAlt: L("حاسوب يعرض جدولًا ورسمًا بيانيًا", "A laptop showing a table and a chart"),
    contact: L("اسألنا عن محتوى الدورة.", "Ask us what the course covers."),
    question: { question: L("هل أحتاج إلى خبرة سابقة؟", "Do I need any experience?"), answer: L("لا، تبدأ الدورة من فتح أول ملف.", "No. The course starts from opening your first file.") },
    own: {
      "hero.stars": L("★ ٤٫٨ من ٥ (٣٢٠ متعلّمًا)", "★ 4.8 out of 5 (320 learners)"),
      "hero.tick_1": L("٢٤ درسًا", "24 lessons"),
      "hero.tick_2": L("ملفات تدريب", "Practice files"),
      "hero.tick_3": L("للمبتدئين", "For beginners"),
      "hero.image_alt": L("حاسوب يعرض جدول بيانات ورسمًا بيانيًا", "A laptop showing a spreadsheet and a chart"),
      "modules.heading": L("أربع وحدات بالترتيب", "Four modules, in order"),
      "modules.line": L("كل وحدة تعتمد على التي قبلها.", "Each module builds on the one before."),
      ...rows("modules.feature", ["title", "line"], [
        [L("الخانات والجداول", "Cells and tables"), L("إدخال البيانات وتنسيقها وترتيبها.", "Entering, formatting and sorting data.")],
        [L("المعادلات", "Formulas"), L("الجمع والمتوسط والشروط والبحث داخل الجدول.", "Sums, averages, conditions and lookups.")],
        [L("الرسوم البيانية", "Charts"), L("اختيار الرسم المناسب لكل سؤال.", "Choosing the right chart for each question.")],
        [L("التقرير", "The report"), L("صفحة واحدة تجمع الأرقام المهمة.", "One page that holds the figures that matter.")],
      ]),
      "benefits.heading": L("ثلاثة ملفات تنفّذها بنفسك", "Three files you build yourself"),
      ...rows("benefits.item", ["title", "text", "image_alt"], [
        [L("ميزانية شهرية", "A monthly budget"), L("جدول يجمع الدخل والمصروفات ويحسب الباقي.", "A table that adds up income and spending and works out what is left."), L("جدول ميزانية على شاشة", "A budget table on a screen")],
        [L("قائمة مخزون", "A stock list"), L("ألوان تنبّهك عندما تقل الكمية.", "Colours that warn you when a quantity runs low."), L("قائمة مخزون بخانات ملوّنة", "A stock list with coloured cells")],
        [L("لوحة مبيعات", "A sales board"), L("رسوم بيانية تتغيّر مع أرقام الجدول.", "Charts that change with the numbers in the table."), L("لوحة فيها رسوم بيانية", "A board of charts")],
      ]),
      "buy.line": L("الدورة كاملة مع كل ملفاتها.", "The full course with all of its files."),
      ...rows("buy.include", ["text", "amount"], [
        [L("دروس فيديو", "Video lessons"), L("٢٤", "24")],
        [L("ملفات تدريب", "Practice files"), L("١٢", "12")],
        [L("ملفات الحل", "Solution files"), L("١٢", "12")],
        [L("ملخّص المعادلات", "Formula sheet"), L("PDF", "PDF")],
      ]),
      "buy.note": L("يصلك رابط التحميل بالبريد الإلكتروني بعد تأكيد الدفع.", "The download link comes by email once payment is confirmed."),
      "reviews.heading": L("ماذا قال المتعلّمون؟", "What learners said"),
      ...rows("reviews.review", ["text", "by"], [
        [L("كنت أكتب الأرقام على الورق. بعد الوحدة الثانية صار عندي جدول يحسبها.", "I used to write figures on paper. After module two I had a table that adds them up."), L("هدى م. · طنطا", "Hoda M. · Tanta")],
        [L("الدروس قصيرة، وملف التدريب جاهز مع كل درس.", "The lessons are short, and each one has a practice file ready."), L("كريم س. · القاهرة", "Karim S. · Cairo")],
        [L("أعدت درس الرسوم البيانية مرتين حتى فهمته.", "I watched the charts lesson twice until it made sense."), L("ندى ع. · المنصورة", "Nada A. · Mansoura")],
      ]),
      "faq-home.heading": L("قبل أن تبدأ", "Before you start"),
      ...questions("faq-home", [
        [L("ما البرنامج الذي أحتاج إليه؟", "Which program do I need?"), L("أي برنامج جداول بيانات يفتح ملفات XLSX.", "Any spreadsheet program that opens XLSX files.")],
        [L("كم مدة الدرس؟", "How long is a lesson?"), L("بين ثماني دقائق وخمس عشرة دقيقة.", "Between eight and fifteen minutes.")],
        [L("هل أشاهد الدروس دون إنترنت؟", "Can I watch offline?"), L("نعم، بعد تحميل ملفات الفيديو على جهازك.", "Yes, once the video files are on your device.")],
        [L("هل الشرح بالعربية؟", "Is the course in Arabic?"), L("نعم، مع ذكر أسماء المعادلات بالإنجليزية.", "Yes, with the formula names in English.")],
        [L("كيف أستلم الدورة؟", "How do I get the course?"), L("يصلك رابط التحميل على بريدك الإلكتروني بعد تأكيد الدفع.", "The download link is emailed to you once payment is confirmed.")],
      ]),
      "closing.top": L("افتح أول ملف.", "Open the first file."),
      "closing.bottom": L("واترك الحساب للجدول.", "Let the table do the sums."),
      "closing.button": L("اشترِ الدورة", "Get the course"),
    },
    photos: { "hero.image": "scene-hero", "benefits.item.0.image": "scene-benefit-1", "benefits.item.1.image": "scene-benefit-2", "benefits.item.2.image": "scene-benefit-3" },
  },
  home: (section) => [
    section("hero", landingHero(), { layout: "split", tone: "shelf" }),
    section("modules", features(), { layout: "side", marker: "number", columns: 2 }),
    section("benefits", imageRows(), { layout: "rows", marker: "number", tone: "page" }),
    atBuy(section("buy", landingBuy(), { layout: "receipt", tone: "shelf" })),
    section("reviews", landingReviews(), { layout: "lead", tone: "page" }),
    section("faq-home", faq(), { layout: "numbered" }),
    section("closing", landingClosing(), { layout: "start", tone: "brand" }),
    section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "page" }),
  ],
});
