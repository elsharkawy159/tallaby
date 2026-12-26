/**
 * Ajenda's demo store and its own copy: planners and printables sold as PDF
 * files. Covers are drawn (`library-media/editions/planners-printables/`).
 * No React here.
 */
import { L } from "../../designs/_kit";
import { deliverySteps, DELIVERY_QUESTIONS, ownCopy } from "../_digital";
import { digitalDemo } from "../_digital-store";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const PHOTO_FOLDER = "planners-printables";
const about = editionPhoto(PHOTO_FOLDER, "scene-about");

export const OWN = ownCopy({
  "hero.page_title": L("هذا الأسبوع", "This week"),
  "hero.note": L("اطبع نسخة لكل أسبوع", "Print one for every week"),
  "hero.task.0.text": L("قائمة المشتريات", "Shopping list"),
  "hero.task.1.text": L("تسليم التقرير", "Hand in the report"),
  "hero.task.2.text": L("موعد الساعة ٥", "Appointment at 5"),
  "hero.task.3.text": L("دفع الفواتير", "Pay the bills"),
  "hero.task.4.text": L("مراجعة الشهر", "Review the month"),
  "month.heading": L("الشهر كله في صفحة", "The whole month on one page"),
  "month.line": L("علّم المواعيد المهمة بألوانك، واترك الباقي لخانات اليوم.", "Mark the dates that matter in your own colours and leave the rest to the day boxes."),
  "month.mark.0.day": L("3", "3"),
  "month.mark.0.text": L("بداية المشروع", "Project starts"),
  "month.mark.1.day": L("12", "12"),
  "month.mark.1.text": L("عيد ميلاد", "A birthday"),
  "month.mark.2.day": L("18", "18"),
  "month.mark.2.text": L("سفر", "Travel"),
  "month.mark.3.day": L("27", "27"),
  "month.mark.3.text": L("مراجعة الميزانية", "Budget review"),
});

export const CONTENT: LookDefaults = {
  announcement: [L("ملفات تخطيط تُطبع أو تُملأ على الجهاز", "Planning files to print or fill in on a device")],
  hero: {
    title: L("رتّب أسبوعك في صفحة", "Your week on one page"),
    line: L("مخططات وجداول وأوراق تمارين بصيغة PDF، تطبعها كلما احتجت إليها.", "Planners, trackers and worksheets in PDF, to print whenever you need them."),
    cta: L("تصفّح المخططات", "Browse the planners"),
    alt: L("صفحة تخطيط أسبوعية", "A weekly planner page"),
  },
  categories: { title: L("ماذا تريد أن تنظّم؟", "What do you want to plan?"), line: L("ملفات للعمل والبيت والدراسة.", "Files for work, home and study.") },
  products: { primary: { title: L("أحدث الملفات", "Newest files"), line: L("صفحات جاهزة للطباعة.", "Pages ready to print.") } },
  features: deliverySteps(L("من الملف إلى مكتبك", "From the file to your desk"), { title: L("اطبع أو املأ", "Print or fill in"), line: L("اطبع الصفحات أو اكتب عليها من جهازك.", "Print the pages, or write on them on your device.") }),
  newsletter: { title: L("صفحات جديدة في بريدك", "New pages in your inbox"), line: L("رسالة عند إضافة ملف جديد.", "A message when a new file is added.") },
  footer: { line: L("مخططات وجداول وأوراق تمارين جاهزة للطباعة.", "Planners, trackers and worksheets, ready to print.") },
  about: {
    title: L("أوراق بسيطة ليوم أوضح", "Simple pages for a clearer day"),
    line: L("ملفات تطبعها متى شئت.", "Files you print whenever you like."),
    alt: L("مخطط شهري على مكتب وحوله أقلام وأوراق ملوّنة", "A monthly planner on a desk with pens and coloured notes"),
    text: L(
      "نصمّم صفحات للتخطيط اليومي والأسبوعي والشهري، وجداول للميزانية، وأوراق تمارين للأطفال.\nوتذكر صفحة كل ملف عدد صفحاته ومقاس الطباعة.",
      "We design pages for daily, weekly and monthly planning, budget tables, and worksheets for children.\nEach file's page gives its number of pages and its print size.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن أي ملف أو مقاس.", "Ask us about any file or size.") },
  faq: {
    line: L("الطباعة والدفع والتحميل.", "Printing, payment and downloads."),
    items: [
      { question: L("بأي مقاس أطبع الصفحات؟", "What size do I print the pages?"), answer: L("تجد مقاس الطباعة في صفحة كل ملف.", "Each file's page gives its print size.") },
      ...DELIVERY_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { about, story: about },
};

export const DEMO = digitalDemo({
  folder: PHOTO_FOLDER,
  name: L("أجندة", "Ajenda"),
  description: L("مخططات وصفحات جاهزة للطباعة.", "Planners and pages ready to print."),
  categories: [
    ["planners", "مخططات", "Planners"],
    ["budget", "ميزانية", "Budget"],
    ["study", "دراسة", "Study"],
    ["kids", "أوراق للأطفال", "Kids' sheets"],
    ["home", "البيت", "Home"],
  ],
  items: [
    ["weekly-pages", "planners", "صفحات أسبوعية", "Weekly pages", 60, "اثنتان وخمسون صفحة مقاس A4.", "Fifty-two A4 pages."],
    ["budget-tables", "budget", "جداول الميزانية", "Budget tables", 70, "دخل ومصروفات وادخار لاثني عشر شهرًا.", "Income, spending and savings for twelve months."],
    ["study-plan", "study", "خطة المذاكرة", "Study plan", 50, "جداول للمواد والمراجعة والاختبارات.", "Tables for subjects, revision and exams."],
    ["daily-pages", "planners", "صفحات يومية", "Daily pages", 55, "مهام ومواعيد وملاحظات ليوم واحد.", "Tasks, times and notes for one day."],
    ["meal-plan", "home", "مخطط الوجبات", "Meal planner", 45, "وجبات الأسبوع وقائمة المشتريات.", "The week's meals and a shopping list."],
    ["project-board", "planners", "لوحة مشروع", "Project board", 65, "مراحل ومهام وتواريخ في صفحة واحدة.", "Stages, tasks and dates on one page."],
    ["savings-chart", "budget", "مخطط الادخار", "Savings chart", 35, "خانات تُلوَّن كلما زاد المبلغ.", "Boxes to colour as the amount grows."],
    ["cleaning-list", "home", "قائمة التنظيف", "Cleaning list", 40, "مهام مقسّمة على أيام الأسبوع.", "Chores split across the week."],
    ["letter-tracing", "kids", "تتبّع الحروف", "Letter tracing", 50, "ثمانٍ وعشرون ورقة لكتابة الحروف.", "Twenty-eight sheets for writing letters."],
    ["number-sheets", "kids", "أوراق الأرقام", "Number sheets", 45, "عدّ وتوصيل وتلوين.", "Counting, matching and colouring."],
    ["reward-chart", "kids", "لوحة المكافآت", "Reward chart", 30, "لوحة أسبوعية بنجوم للتلوين.", "A weekly chart with stars to colour."],
    ["notes-pages", "study", "صفحات الملاحظات", "Notes pages", 35, "أوراق مسطّرة بهامش للأسئلة.", "Lined pages with a margin for questions."],
    ["bills-tracker", "budget", "متابعة الفواتير", "Bill tracker", 40, "مواعيد الفواتير ومبالغها في جدول.", "Bill dates and amounts in one table."],
    ["travel-list", "home", "قائمة السفر", "Travel list", 40, "أمتعة وحجوزات ومواعيد.", "Packing, bookings and times."],
  ],
});
