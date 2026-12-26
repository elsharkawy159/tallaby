/**
 * Roznama (`roznama`, «روزنامة», a wall almanac): a landing theme that sells
 * one planner, a printable year (ROADMAP F-161). Built, not released.
 *
 * Quiet and centred: a line of words over the year spread out in pages. Olive
 * `#3d5a2a` carries every buy button; pale sage shelf `#e6eddc`, near-white
 * paper, plum `#8a3b63` as the accent in the drawings. Zain over Tajawal.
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

const KEY = "roznama";

export const ROZNAMA = digitalLanding({
  key: KEY,
  name: L("روزنامة", "Roznama"),
  description: L(
    "صفحة هبوط لمخطط سنوي واحد: كلام هادئ في المنتصف فوق صفحات السنة، ثم ما في الداخل، ثم الشراء.",
    "A landing page for one yearly planner: quiet centred words over the pages of the year, then what is inside, then the buy panel.",
  ),
  style: ["minimal", "warm"],
  sortOrder: 1940,
  palette: ["#3d5a2a", "#e6eddc", "#fcfdfa", "#8a3b63"],
  colors: { primary: "#3d5a2a", secondary: "#e6eddc", background: "#fcfdfa", foreground: "#1f2a18", muted: "#55614b", border: "#cfdabf", accent: "#8a3b63" },
  fonts: { heading: "Zain", body: "Tajawal" },
  radius: 24,
  containerMaxWidth: 1240,
  productStage: { ratio: "1:1", fit: "cover", background: "#e6eddc", padding: 0 },
  motionLevel: "refined",
  productPage: { thumbs: "bottom", surface: "shelf", band: "paper" },
  card: "quiet",
  header: "centered",
  footer: "columns",
  demo: digitalDemo({
    folder: landingFolder(KEY),
    name: L("روزنامة", "Roznama"),
    description: L("مخططات سنوية للطباعة.", "Yearly planners to print."),
    categories: [["planners", "المخططات", "Planners"], ["pages", "صفحات إضافية", "Extra pages"]],
    items: [
      ["year-planner", "planners", "مخطط السنة", "The Year Planner", 140, "مئة وأربع وثمانون صفحة PDF للسنة والشهر والأسبوع.", "A hundred and eighty-four PDF pages for the year, the month and the week."],
      ["school-planner", "planners", "مخطط العام الدراسي", "School year planner", 110, "صفحات للمواد والواجبات والاختبارات.", "Pages for subjects, homework and exams."],
      ["habit-pages", "pages", "صفحات العادات", "Habit pages", 40, "اثنتا عشرة صفحة لمتابعة العادات اليومية.", "Twelve pages to follow daily habits."],
      ["budget-pages", "pages", "صفحات الميزانية", "Budget pages", 45, "جداول شهرية للدخل والمصروفات.", "Monthly tables for income and spending."],
    ],
  }),
  copy: {
    announcement: L("ملف PDF للطباعة أو للكتابة على الجهاز اللوحي", "A PDF to print or write on with a tablet"),
    hero: { title: L("سنة كاملة في ملف واحد", "A whole year in one file"), line: L("مخطط بلا تواريخ مطبوعة، تبدؤه في أي شهر وتطبع منه ما تحتاج إليه.", "An undated planner. Start it in any month and print only the pages you need.") },
    newsletter: { title: L("صفحات جديدة في بريدك", "New pages in your inbox"), line: L("رسالة عند إضافة مخطط أو صفحات جديدة.", "A message when a planner or new pages are added.") },
    footer: L("مخططات وصفحات جاهزة للطباعة.", "Planners and pages, ready to print."),
    about: {
      title: L("صفحات واضحة لأيام مزدحمة", "Clear pages for full days"),
      line: L("مخططات بسيطة بلا زحام.", "Simple planners with room to write."),
      text: L("نصمّم مخططات بصيغة PDF للعمل والبيت والدراسة، بمساحات كافية للكتابة.\nوتجد في صفحة كل ملف عدد صفحاته ومقاس الطباعة.", "We design PDF planners for work, home and study, with enough room to write.\nEach file's page gives its number of pages and its print size."),
    },
    aboutAlt: L("صفحات مخطط على مكتب وبجانبها قلم وغصن", "Planner pages on a desk with a pen and a sprig"),
    contact: L("اسألنا عن المقاسات والصفحات.", "Ask us about sizes and pages."),
    question: { question: L("بأي مقاس أطبع المخطط؟", "What size do I print?"), answer: L("الصفحات بمقاس A4، ويمكن طباعتها بمقاس A5.", "The pages are A4 and can also be printed at A5.") },
    own: {
      "hero.stars": L("★ ٤٫٨ من ٥ (٤٧٠ تقييمًا)", "★ 4.8 out of 5 (470 ratings)"),
      "hero.tick_1": L("١٨٤ صفحة", "184 pages"),
      "hero.tick_2": L("بلا تواريخ", "Undated"),
      "hero.tick_3": L("مقاس A4 وA5", "A4 and A5"),
      "hero.image_alt": L("صفحات المخطط مفرودة في صف واحد", "The planner's pages fanned out in a row"),
      "inside.heading": L("ثلاث نظرات إلى وقتك", "Three views of your time"),
      ...rows("inside.item", ["title", "text", "image_alt"], [
        [L("السنة", "The year"), L("اثنا عشر شهرًا في صفحتين متقابلتين.", "Twelve months across two facing pages."), L("صفحة السنة", "The year page")],
        [L("الشهر", "The month"), L("خانة لكل يوم وعمود للأهداف.", "A box for every day and a column for goals."), L("صفحة الشهر", "The month page")],
        [L("الأسبوع", "The week"), L("سبعة أيام ومساحة للملاحظات.", "Seven days and room for notes."), L("صفحة الأسبوع", "The week page")],
      ]),
      "extras.heading": L("صفحات إضافية في الملف", "Extra pages in the file"),
      ...rows("extras.feature", ["title", "line"], [
        [L("الميزانية", "Budget"), L("جدول لكل شهر.", "A table for each month.")],
        [L("العادات", "Habits"), L("متابعة يومية في صفحة.", "A daily tracker on one page.")],
        [L("المشاريع", "Projects"), L("خطوات ومواعيد.", "Steps and dates.")],
        [L("الملاحظات", "Notes"), L("صفحات مسطّرة ومنقّطة.", "Lined and dotted pages.")],
      ]),
      "buy.line": L("ملف واحد فيه كل الصفحات، مع روابط داخلية بين الشهور للأجهزة اللوحية.", "One file with every page, and links between the months for tablets."),
      ...rows("buy.include", ["text", "amount"], [
        [L("صفحات أسبوعية", "Weekly pages"), L("١٠٤", "104")],
        [L("صفحات شهرية", "Monthly pages"), L("٢٤", "24")],
        [L("صفحات إضافية", "Extra pages"), L("٥٦", "56")],
      ]),
      "buy.note": L("يصلك رابط التحميل بالبريد الإلكتروني بعد تأكيد الدفع.", "The download link comes by email once payment is confirmed."),
      "faq-home.heading": L("أسئلة قبل الطباعة", "Before you print"),
      ...questions("faq-home", [
        [L("هل يصلني مخطط مطبوع؟", "Do I get a printed planner?"), L("لا، هو ملف PDF تطبعه بنفسك أو تكتب عليه من جهازك.", "No. It is a PDF you print yourself or write on with a device.")],
        [L("متى أبدأ به؟", "When can I start?"), L("في أي شهر، لأن الصفحات بلا تواريخ.", "In any month, because the pages are undated.")],
        [L("هل أطبع صفحات محددة؟", "Can I print only some pages?"), L("نعم، اختر أرقام الصفحات من نافذة الطباعة.", "Yes. Choose the page numbers in the print window.")],
        [L("هل يعمل على الجهاز اللوحي؟", "Does it work on a tablet?"), L("نعم، في أي تطبيق يسمح بالكتابة على ملفات PDF.", "Yes, in any app that lets you write on PDF files.")],
        [L("كيف أستلم الملف؟", "How do I get the file?"), L("يصلك رابط التحميل على بريدك الإلكتروني بعد تأكيد الدفع.", "The download link is emailed to you once payment is confirmed.")],
      ]),
      "reviews.heading": L("كيف يستخدمونه؟", "How people use it"),
      ...rows("reviews.review", ["text", "by"], [
        [L("أطبع أربعة أسابيع كل مرة وأضعها في ملف صغير.", "I print four weeks at a time and keep them in a small folder."), L("منى ب. · القاهرة", "Mona B. · Cairo")],
        [L("بدأته في منتصف السنة دون صفحات ضائعة.", "I started mid-year and wasted no pages."), L("حسام ت. · الزقازيق", "Hossam T. · Zagazig")],
        [L("أكتب عليه من الجهاز اللوحي، والتنقل بين الشهور سهل.", "I write on it on my tablet, and moving between months is easy."), L("رنا ج. · الإسكندرية", "Rana G. · Alexandria")],
      ]),
      "closing.top": L("ابدأ من أي شهر", "Start in any month"),
      "closing.bottom": L("واطبع صفحتك الأولى", "and print your first page"),
      "closing.button": L("اشترِ المخطط", "Get the planner"),
    },
    photos: { "hero.image": "scene-hero", "inside.item.0.image": "scene-benefit-1", "inside.item.1.image": "scene-benefit-2", "inside.item.2.image": "scene-benefit-3" },
  },
  home: (section) => [
    section("hero", landingHero(), { layout: "center", tone: "shelf" }),
    section("inside", imageRows(), { layout: "columns", marker: "number", ratio: "portrait", tone: "page" }),
    section("extras", features(), { layout: "cards", marker: "check", icon_style: "circle", columns: 4 }),
    atBuy(section("buy", landingBuy(), { layout: "split", tone: "page" })),
    section("faq-home", faq(), { layout: "list" }),
    section("reviews", landingReviews(), { layout: "cards", tone: "shelf" }),
    section("closing", landingClosing(), { layout: "frame", tone: "brand" }),
    section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "page" }),
  ],
});
