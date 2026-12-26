/**
 * Sabbora's demo store and its own copy: recorded courses sold as video and
 * PDF files. Covers are drawn (`library-media/editions/online-courses/`).
 * Copy follows the template-copywriter skill: no certificate, no result and no
 * live support is promised. No React here.
 */
import { L } from "../../designs/_kit";
import { deliverySteps, DELIVERY_QUESTIONS, ownCopy } from "../_digital";
import { digitalDemo } from "../_digital-store";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const PHOTO_FOLDER = "online-courses";
const about = editionPhoto(PHOTO_FOLDER, "scene-about");

export const OWN = ownCopy({
  "hero.list_title": L("من دورة تحليل البيانات", "From the data analysis course"),
  "hero.lesson.0.title": L("قراءة الجدول وفهمه", "Reading a table"),
  "hero.lesson.1.title": L("تنظيف البيانات", "Cleaning the data"),
  "hero.lesson.2.title": L("أول رسم بياني", "Your first chart"),
  "outline.heading": L("ماذا تجد داخل الدورة؟", "What is inside a course?"),
  "outline.line": L("تُقسَّم كل دورة إلى أجزاء واضحة. يختلف المحتوى من دورة إلى أخرى، وتجده كاملًا في صفحتها.", "Every course is split into clear parts. The content differs from one to the next, and its page lists it in full."),
  "outline.part.0.title": L("الأساسيات", "The basics"),
  "outline.part.0.text": L("المفاهيم والأدوات التي تحتاج إليها قبل أن تبدأ.", "The ideas and tools you need before you start."),
  "outline.part.1.title": L("الشرح العملي", "Worked lessons"),
  "outline.part.1.text": L("دروس مسجّلة تعرض كل خطوة على الشاشة.", "Recorded lessons that show each step on screen."),
  "outline.part.2.title": L("ملفات التدريب", "Practice files"),
  "outline.part.2.text": L("ملفات تعمل عليها بنفسك أثناء المشاهدة.", "Files you work on yourself while you watch."),
  "outline.part.3.title": L("المشروع", "The project"),
  "outline.part.3.text": L("تطبيق كامل يجمع ما ورد في الدروس.", "One full exercise that brings the lessons together."),
});

export const CONTENT: LookDefaults = {
  announcement: [L("دورات مسجّلة تشاهدها في الوقت الذي يناسبك", "Recorded courses to watch in your own time")],
  hero: {
    title: L("تعلّم مهارة جديدة خطوة بخطوة", "Learn a new skill, step by step"),
    line: L("دورات مسجّلة في البرمجة والتصميم واللغات والأعمال، مع ملفات للتدريب.", "Recorded courses in coding, design, languages and business, with files to practise on."),
    cta: L("تصفّح الدورات", "Browse the courses"),
    alt: L("نافذة درس مسجّل", "A recorded lesson window"),
  },
  categories: { title: L("ماذا تريد أن تتعلّم؟", "What do you want to learn?"), line: L("اختر المجال وابدأ من مستواك.", "Pick a subject and start at your level.") },
  products: { primary: { title: L("أحدث الدورات", "Newest courses"), line: L("دروس فيديو وملفات تُحمَّل على جهازك.", "Video lessons and files to download.") } },
  features: deliverySteps(L("كيف تبدأ الدورة؟", "How do you start a course?"), { title: L("ابدأ الدرس الأول", "Start lesson one"), line: L("حمّل الدروس وشاهدها بالترتيب.", "Download the lessons and watch them in order.") }),
  newsletter: { title: L("دورات جديدة في بريدك", "New courses in your inbox"), line: L("رسالة عند إضافة دورة جديدة.", "A message when a new course is added.") },
  footer: { line: L("دورات مسجّلة وملفات تدريب للمبتدئين وأصحاب الخبرة.", "Recorded courses and practice files for beginners and beyond.") },
  about: {
    title: L("دروس واضحة لمن يحب التعلّم وحده", "Clear lessons for people who learn alone"),
    line: L("شرح مسجّل وملفات للتطبيق.", "Recorded teaching and files to practise on."),
    alt: L("حاسوب يعرض درسًا وحوله دفتر وقلم", "A laptop showing a lesson, with a notebook and a pencil"),
    text: L(
      "نقدّم دورات مسجّلة في مجالات مختلفة، مقسّمة إلى دروس قصيرة ومعها ملفات للتدريب.\nوتجد في صفحة كل دورة محتواها وصيغ ملفاتها والمستوى المناسب لها.",
      "We offer recorded courses in different subjects, split into short lessons with files to practise on.\nEach course's page lists its content, its file formats and the level it suits.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن محتوى أي دورة.", "Ask us what any course covers.") },
  faq: {
    line: L("الدورات والدفع والتحميل.", "Courses, payment and downloads."),
    items: [
      { question: L("كيف أعرف أن الدورة تناسبني؟", "How do I know a course suits me?"), answer: L("تجد في صفحة كل دورة المستوى المطلوب وقائمة الدروس.", "Each course's page gives the level it needs and its list of lessons.") },
      ...DELIVERY_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { about, story: about },
};

export const DEMO = digitalDemo({
  folder: PHOTO_FOLDER,
  name: L("سبورة", "Sabbora"),
  description: L("دورات مسجّلة وملفات تدريب.", "Recorded courses and practice files."),
  categories: [
    ["coding", "البرمجة", "Coding"],
    ["design", "التصميم", "Design"],
    ["languages", "اللغات", "Languages"],
    ["business", "الأعمال", "Business"],
    ["crafts", "الهوايات", "Hobbies"],
    ["photo", "التصوير", "Photography"],
  ],
  items: [
    ["data-analysis", "coding", "تحليل البيانات للمبتدئين", "Data analysis for beginners", 650, "دروس فيديو وجداول للتدريب على تنظيف البيانات ورسمها.", "Video lessons and tables to practise cleaning and charting data."],
    ["photo-editing", "photo", "تعديل الصور من الصفر", "Photo editing from scratch", 480, "دروس في القص والألوان والطبقات مع صور للتدريب.", "Lessons on cropping, colour and layers, with practice photos."],
    ["english-conversation", "languages", "محادثة إنجليزية يومية", "Everyday English conversation", 420, "مواقف يومية مسجّلة مع نصوص الحوار.", "Recorded everyday scenes with their scripts."],
    ["web-basics", "coding", "أساسيات بناء المواقع", "Website basics", 590, "دروس في HTML وCSS مع ملفات المشروع.", "HTML and CSS lessons with the project files."],
    ["watercolour", "crafts", "الرسم بالألوان المائية", "Watercolour painting", 360, "دروس في المزج والتدرّج مع رسومات للتلوين.", "Lessons on mixing and washes, with outlines to paint."],
    ["logo-design", "design", "تصميم الشعارات", "Logo design", 520, "من الفكرة إلى الملف النهائي مع أمثلة مفتوحة.", "From idea to final file, with open examples."],
    ["arabic-calligraphy", "crafts", "مدخل إلى الخط العربي", "Introduction to Arabic calligraphy", 380, "دروس في الحروف المفردة وأوراق للتمرين.", "Lessons on single letters, with practice sheets."],
    ["french-start", "languages", "الفرنسية للمبتدئين", "French for beginners", 440, "نطق وقواعد وتمارين بصيغة PDF.", "Pronunciation, grammar and PDF exercises."],
    ["store-marketing", "business", "التسويق للمتاجر الصغيرة", "Marketing for small shops", 560, "دروس في المحتوى والإعلانات مع خطة للتعبئة.", "Lessons on content and ads, with a plan to fill in."],
    ["bookkeeping", "business", "حسابات المشروع الصغير", "Small business bookkeeping", 490, "شرح الدخل والمصروفات مع جدول جاهز.", "Income and spending explained, with a ready table."],
    ["presentations", "business", "إعداد العروض التقديمية", "Building presentations", 350, "ترتيب الأفكار وتصميم الشرائح مع قوالب.", "Ordering ideas and designing slides, with templates."],
    ["phone-video", "photo", "تصوير الفيديو بالهاتف", "Filming with a phone", 390, "دروس في الإضاءة والزوايا والمونتاج.", "Lessons on light, angles and editing."],
    ["python-start", "coding", "البداية مع بايثون", "Getting started with Python", 620, "دروس قصيرة وتمارين مع الحلول.", "Short lessons and exercises with solutions."],
    ["app-screens", "design", "تصميم واجهات التطبيقات", "Designing app screens", 610, "من الرسم الأول إلى نموذج يمكن تجربته.", "From first sketch to a prototype you can try."],
    ["crochet", "crafts", "الكروشيه خطوة بخطوة", "Crochet step by step", 320, "الغرز الأساسية وثلاثة نماذج للتنفيذ.", "The basic stitches and three patterns to make."],
  ],
});
