/**
 * Hamish (`hamish`, «هامش», the margin where a cook writes notes): a landing
 * theme that sells one e-book, a cookbook of weekday dinners (ROADMAP F-161).
 * Built, not released.
 *
 * Tomato `#a8321f` carries every buy button; pale tomato-water shelf
 * `#fbe6e0`, white pages, basil green `#3f6b3a` as the accent. El Messiri over
 * Almarai. The promise sits on a page laid over the cover, like a title page.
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
import { richText } from "../kit/sections/rich-text";

const KEY = "hamish";

export const HAMISH = digitalLanding({
  key: KEY,
  name: L("هامش", "Hamish"),
  description: L(
    "صفحة هبوط لكتاب إلكتروني واحد: صفحة عنوان فوق الغلاف، ونماذج من الداخل، ولوحة شراء واضحة.",
    "A landing page for one e-book: a title page over the cover, a look inside, and a clear buy panel.",
  ),
  style: ["warm", "classic"],
  sortOrder: 1920,
  palette: ["#a8321f", "#fbe6e0", "#ffffff", "#3f6b3a"],
  colors: { primary: "#a8321f", secondary: "#fbe6e0", background: "#ffffff", foreground: "#2c1511", muted: "#6b4e47", border: "#efcfc6", accent: "#3f6b3a" },
  fonts: { heading: "El Messiri", body: "Almarai" },
  radius: 6,
  containerMaxWidth: 1240,
  productStage: { ratio: "1:1", fit: "cover", background: "#fbe6e0", padding: 0 },
  motionLevel: "refined",
  productPage: { thumbs: "side", surface: "flat", band: "shelf" },
  card: "editorial",
  header: "centered",
  footer: "line",
  demo: digitalDemo({
    folder: landingFolder(KEY),
    name: L("هامش", "Hamish"),
    description: L("كتب طبخ إلكترونية.", "Cookbooks as e-books."),
    categories: [["books", "كتب الطبخ", "Cookbooks"], ["sheets", "أوراق المطبخ", "Kitchen sheets"]],
    items: [
      ["weekday-dinners", "books", "عشاء كل يوم", "Weekday Dinners", 180, "ستون وصفة عشاء بمقادير وخطوات قصيرة، بصيغتي PDF وEPUB.", "Sixty dinner recipes with short steps, in PDF and EPUB."],
      ["soups-book", "books", "كتاب الشوربات", "The Soup Book", 120, "ثلاثون شوربة من خضراوات السوق.", "Thirty soups from market vegetables."],
      ["shopping-sheets", "sheets", "أوراق المشتريات", "Shopping sheets", 40, "قوائم مشتريات أسبوعية للطباعة.", "Weekly shopping lists to print."],
      ["measures-chart", "sheets", "جدول المقادير", "Measures chart", 35, "تحويل الأكواب والملاعق إلى جرامات.", "Cups and spoons turned into grams."],
    ],
  }),
  copy: {
    announcement: L("كتاب إلكتروني بصيغتي PDF وEPUB", "An e-book in PDF and EPUB"),
    hero: { title: L("ستون عشاءً لأيام الأسبوع", "Sixty dinners for weekdays"), line: L("كتاب وصفات بمكوّنات من السوق القريب وخطوات قصيرة تقرؤها من الهاتف وأنت تطبخ.", "A recipe book with everyday ingredients and short steps to follow on your phone as you cook.") },
    newsletter: { title: L("وصفة في بريدك", "A recipe in your inbox"), line: L("وصفات جديدة وأخبار الكتب عبر البريد الإلكتروني.", "New recipes and book news, by email.") },
    footer: L("كتب طبخ إلكترونية بخطوات واضحة.", "Cookbooks as e-books, with clear steps."),
    about: {
      title: L("وصفات مكتوبة لمن يطبخ", "Recipes written for cooks"),
      line: L("مقادير واضحة وخطوات قصيرة.", "Clear amounts and short steps."),
      text: L("نكتب كتب طبخ إلكترونية بمكوّنات يسهل العثور عليها وخطوات مرتّبة.\nوتجد في صفحة كل كتاب عدد الوصفات والصفحات وصيغ الملفات.", "We write cookbooks as e-books, with ingredients that are easy to find and steps in order.\nEach book's page gives its number of recipes, its pages and its file formats."),
    },
    aboutAlt: L("كتاب طبخ مفتوح وحوله طماطم وريحان", "An open cookbook with tomatoes and basil around it"),
    contact: L("اسألنا عن أي كتاب أو وصفة.", "Ask us about any book or recipe."),
    question: { question: L("بأي صيغة يأتي الكتاب؟", "What format is the book in?"), answer: L("ملف PDF للطباعة والقراءة، وملف EPUB لتطبيقات القراءة.", "A PDF to print or read, and an EPUB for reading apps.") },
    own: {
      "hero.stars": L("★ ٤٫٩ من ٥ (٢١٠ قرّاء)", "★ 4.9 out of 5 (210 readers)"),
      "hero.tick_1": L("٦٠ وصفة", "60 recipes"),
      "hero.tick_2": L("١٤٨ صفحة", "148 pages"),
      "hero.tick_3": L("PDF وEPUB", "PDF and EPUB"),
      "hero.image_alt": L("جهاز لوحي يعرض غلاف كتاب الطبخ وحوله خضراوات", "A tablet showing the cookbook's cover, with vegetables around it"),
      "idea.heading": L("ماذا نطبخ اليوم؟ الجواب في صفحة واحدة.", "What's for dinner? The answer fits on one page."),
      "inside.heading": L("ثلاثة أبواب في الكتاب", "Three chapters inside"),
      ...rows("inside.item", ["title", "text", "image_alt"], [
        [L("في مقلاة واحدة", "One pan"), L("أطباق تُطهى وتُقدَّم في المقلاة نفسها.", "Meals cooked and served in the same pan."), L("مقلاة فيها خضراوات", "A pan of vegetables")],
        [L("من الفرن", "From the oven"), L("صوانٍ تُحضَّر ثم تُترك للفرن.", "Trays you prepare, then leave to the oven."), L("صينية فرن", "An oven tray")],
        [L("شوربات وسلطات", "Soups and salads"), L("وصفات خفيفة لأول الأسبوع وآخره.", "Light recipes for either end of the week."), L("وعاء شوربة", "A bowl of soup")],
      ]),
      "buy.line": L("ستون وصفة مرتّبة حسب الوقت، ومعها قوائم مشتريات.", "Sixty recipes sorted by time, with shopping lists."),
      ...rows("buy.include", ["text", "amount"], [
        [L("الكتاب بصيغة PDF", "The book in PDF"), L("١٤٨ صفحة", "148 pages")],
        [L("الكتاب بصيغة EPUB", "The book in EPUB"), L("لتطبيقات القراءة", "For reading apps")],
        [L("قوائم مشتريات", "Shopping lists"), L("١٢ قائمة", "12 lists")],
      ]),
      "buy.note": L("يصلك رابط التحميل بالبريد الإلكتروني بعد تأكيد الدفع.", "The download link comes by email once payment is confirmed."),
      "page.heading": L("كل وصفة في صفحة واحدة", "Every recipe on one page"),
      ...rows("page.feature", ["title", "line"], [
        [L("وقت الطهي", "Cooking time"), L("مكتوب في أعلى الصفحة.", "At the top of the page.")],
        [L("مقادير لأربعة", "Serves four"), L("مع طريقة تقليلها لاثنين.", "With amounts for two.")],
        [L("خطوات مرقّمة", "Numbered steps"), L("ست خطوات في أغلب الوصفات.", "Six steps in most recipes.")],
        [L("بدائل", "Swaps"), L("ما تستخدمه إذا نقص مكوّن.", "What to use when you run out.")],
      ]),
      "reviews.heading": L("من مطابخ القرّاء", "From readers' kitchens"),
      ...rows("reviews.review", ["text", "by"], [
        [L("طبخت من باب المقلاة أسبوعًا كاملًا، والتنظيف قليل.", "I cooked from the one-pan chapter for a week. Very little washing up."), L("سارة ح. · الإسكندرية", "Sara H. · Alexandria")],
        [L("أفتح الوصفة على الهاتف بجانب الموقد، والخط واضح.", "I keep the recipe open by the stove, and the type is easy to read."), L("يوسف ر. · الجيزة", "Youssef R. · Giza")],
      ]),
      "faq-home.heading": L("أسئلة عن الكتاب", "About the book"),
      ...questions("faq-home", [
        [L("هل يصلني كتاب مطبوع؟", "Do I get a printed book?"), L("لا، الكتاب ملف رقمي تُحمّله على جهازك.", "No. The book is a digital file you download.")],
        [L("هل أطبع الصفحات؟", "Can I print the pages?"), L("نعم، ملف PDF مقاسه A5 ويناسب الطباعة المنزلية.", "Yes. The PDF is A5 and suits a home printer.")],
        [L("هل فيه وصفات نباتية؟", "Are there vegetarian recipes?"), L("نعم، ثماني عشرة وصفة عليها علامة خاصة.", "Yes, eighteen of them, each one marked.")],
        [L("ما الأدوات المطلوبة؟", "What equipment do I need?"), L("مقلاة وقدر وصينية فرن.", "A pan, a pot and an oven tray.")],
        [L("كيف أستلم الكتاب؟", "How do I get the book?"), L("يصلك رابط التحميل على بريدك الإلكتروني بعد تأكيد الدفع.", "The download link is emailed to you once payment is confirmed.")],
      ]),
      "closing.top": L("العشاء اليوم", "Tonight's dinner"),
      "closing.bottom": L("في الصفحة الأولى", "is on page one"),
      "closing.button": L("اشترِ الكتاب", "Get the book"),
    },
    photos: { "hero.image": "scene-hero", "inside.item.0.image": "scene-benefit-1", "inside.item.1.image": "scene-benefit-2", "inside.item.2.image": "scene-benefit-3" },
  },
  home: (section) => [
    section("hero", landingHero(), { layout: "card", tone: "shelf" }),
    section("idea", richText(), { layout: "statement", align: "center", tone: "page" }),
    section("inside", imageRows(), { layout: "columns", marker: "number", ratio: "square", tone: "page" }),
    atBuy(section("buy", landingBuy(), { layout: "split", tone: "brand" })),
    section("page", features(), { layout: "ruled", marker: "none", columns: 4 }),
    section("reviews", landingReviews(), { layout: "quotes", tone: "shelf" }),
    section("faq-home", faq(), { layout: "split" }),
    section("closing", landingClosing(), { layout: "frame", tone: "shelf" }),
    section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "page" }),
  ],
});
