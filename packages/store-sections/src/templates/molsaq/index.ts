/**
 * Molsaq (`molsaq`, «ملصق», a poster): a landing theme that sells one design
 * pack, a set of social posts (ROADMAP F-163). Built, not released.
 *
 * A street poster: heavy black type across the page on flat yellow. Black
 * `#141414` carries every buy button, yellow `#ffdf3d` is the shelf, orange
 * `#ff5a1f` the one spark. Kufam over Cairo, square corners.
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
import { textMarquee } from "../kit/sections/text-marquee";

const KEY = "molsaq";

export const MOLSAQ = digitalLanding({
  key: KEY,
  name: L("ملصق", "Molsaq"),
  description: L(
    "صفحة هبوط لحزمة تصاميم واحدة على هيئة إعلان شارع: عنوان بعرض الصفحة على خلفية صفراء، وشريط متحرك، ولوحة شراء.",
    "A landing page for one design pack, like a street poster: a page-wide heading on yellow, a moving strip, and a buy panel.",
  ),
  style: ["bold", "playful"],
  sortOrder: 1930,
  palette: ["#ffdf3d", "#141414", "#ff5a1f", "#ffffff"],
  colors: { primary: "#141414", secondary: "#ffdf3d", background: "#ffffff", foreground: "#141414", muted: "#4d4a3c", border: "#d9d5c3", accent: "#ff5a1f" },
  fonts: { heading: "Kufam", body: "Cairo" },
  radius: 0,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "cover", background: "#ffdf3d", padding: 0 },
  motionLevel: "refined",
  productPage: { thumbs: "bottom", surface: "flat", band: "paper" },
  card: "outline",
  header: "minimal",
  footer: "brand",
  demo: digitalDemo({
    folder: landingFolder(KEY),
    name: L("ملصق", "Molsaq"),
    description: L("حزم تصاميم لمنشورات التواصل.", "Design packs for social posts."),
    categories: [["packs", "حزم المنشورات", "Post packs"], ["extras", "إضافات", "Extras"]],
    items: [
      ["bold-posts-pack", "packs", "حزمة المنشورات الجريئة", "Bold posts pack", 320, "مئة وعشرون تصميمًا مربعًا وطوليًا بملفات مفتوحة.", "A hundred and twenty square and tall designs in open files."],
      ["calm-posts-pack", "packs", "حزمة المنشورات الهادئة", "Calm posts pack", 280, "ثمانون تصميمًا بألوان ناعمة ومساحات بيضاء.", "Eighty designs in soft colours with plenty of space."],
      ["shapes-set", "extras", "مجموعة أشكال", "Shapes set", 90, "مئتا شكل بصيغة SVG.", "Two hundred shapes in SVG."],
      ["textures-set", "extras", "مجموعة خامات", "Textures set", 110, "أربعون خلفية ورقية عالية الدقة.", "Forty paper backgrounds at high resolution."],
    ],
  }),
  copy: {
    announcement: L("١٢٠ تصميمًا قابلًا للتعديل", "120 editable designs"),
    hero: { title: L("منشورات تُقرأ من بعيد", "Posts you can't scroll past"), line: L("حزمة تصاميم بألوان قوية وعناوين كبيرة، جاهزة لنصوصك وصورك.", "A design pack with strong colours and big headings, ready for your words and pictures.") },
    newsletter: { title: L("تصاميم جديدة في بريدك", "New designs in your inbox"), line: L("رسالة عند إضافة حزمة جديدة.", "A message when a new pack is added.") },
    footer: L("حزم تصاميم لمنشورات التواصل.", "Design packs for social posts."),
    about: {
      title: L("تصاميم تبدأ بالعنوان", "Designs that start with the headline"),
      line: L("ملفات مفتوحة وألوان قوية.", "Open files and strong colours."),
      text: L("نصمّم حزم منشورات للمتاجر وصنّاع المحتوى، بملفات مفتوحة تتغيّر ألوانها ونصوصها بسهولة.\nوتجد في صفحة كل حزمة مقاساتها وصيغ ملفاتها.", "We design post packs for shops and creators, in open files whose colours and words are easy to change.\nEach pack's page gives its sizes and file formats."),
    },
    aboutAlt: L("تصاميم ملوّنة معلّقة على جدار", "Colourful designs pinned to a wall"),
    contact: L("اسألنا عن أي حزمة أو صيغة.", "Ask us about any pack or format."),
    question: { question: L("بأي برنامج أعدّل التصاميم؟", "Which program do I edit in?"), answer: L("ملفات PSD تفتح في برامج تعديل الصور، وملفات SVG في برامج الرسم.", "PSD files open in photo editors and SVG files in drawing programs.") },
    own: {
      "hero.stars": L("★ ٤٫٧ من ٥ (٥٤٠ مصمّمًا)", "★ 4.7 out of 5 (540 designers)"),
      "hero.tick_1": L("منشور وقصة لكل تصميم", "A post and a story of each"),
      "hero.tick_2": L("ملفات PSD وSVG", "PSD and SVG files"),
      "hero.tick_3": L("ألوان تتغيّر معًا", "Linked colours"),
      "hero.image_alt": L("مجموعة منشورات ملوّنة متراكبة", "A spread of overlapping colour posts"),
      ...rows("strip.phrase", ["text"], [[L("منشورات", "Posts")], [L("قصص", "Stories")], [L("أغلفة", "Covers")], [L("عروض منتجات", "Product shots")], [L("إعلانات", "Announcements")]]),
      "benefits.heading": L("ثلاثة أنماط في الحزمة", "Three styles in the pack"),
      ...rows("benefits.item", ["title", "text", "image_alt"], [
        [L("عناوين كبيرة", "Big headlines"), L("مساحة واسعة لجملة واحدة قوية.", "Wide space for one strong line."), L("تصميم بأشرطة سوداء على أصفر", "A design with black bars on yellow")],
        [L("أشكال هندسية", "Geometric shapes"), L("دوائر وأقواس حول صورة المنتج.", "Circles and arcs around a product photo."), L("تصميم بدوائر وأقواس", "A design of circles and arcs")],
        [L("قصاصات", "Cut-outs"), L("أشكال غير منتظمة كأنها قُصّت من ورق.", "Uneven shapes, as if cut from paper."), L("تصميم بقصاصات ملوّنة", "A design of coloured cut-outs")],
      ]),
      "buy.line": L("كل تصميم بمقاسين: مربع وطولي.", "Every design in two sizes: square and tall."),
      ...rows("buy.include", ["text", "amount"], [
        [L("تصاميم مربعة \u20661080 × 1080\u2069", "Square designs, 1080 × 1080"), L("٦٠", "60")],
        [L("تصاميم طولية \u20661080 × 1920\u2069", "Tall designs, 1080 × 1920"), L("٦٠", "60")],
        [L("دليل ألوان", "Colour guide"), L("PDF", "PDF")],
      ]),
      "buy.note": L("يصلك رابط التحميل بالبريد الإلكتروني بعد تأكيد الدفع.", "The download link comes by email once payment is confirmed."),
      "files.heading": L("ملفات مرتّبة", "Tidy files"),
      "files.line": L("تجد كل شيء باسمه.", "Everything is named."),
      ...rows("files.feature", ["title", "line"], [
        [L("نص مفتوح", "Live text"), L("غيّر العنوان مباشرة.", "Change the headline directly.")],
        [L("صورة بديلة", "Photo slots"), L("ضع صورتك في الإطار.", "Drop your photo in the frame.")],
        [L("لون واحد للكل", "One colour for all"), L("غيّره مرة فيتغيّر التصميم.", "Change it once and the design follows.")],
        [L("طبقات مسمّاة", "Named layers"), L("تصل إلى العنصر من اسمه.", "Find a part by its name.")],
      ]),
      "reviews.heading": L("من استخدم الحزمة", "People who used it"),
      ...rows("reviews.review", ["text", "by"], [
        [L("جهّزت منشورات الشهر في جلسة واحدة.", "I had a month of posts ready in one sitting."), L("ليلى ف. · القاهرة", "Laila F. · Cairo")],
        [L("غيّرت اللون الأساسي فظهرت كلها بألوان متجري.", "I changed the main colour and they all matched my shop."), L("عمرو ن. · بورسعيد", "Amr N. · Port Said")],
        [L("أستخدم نمط القصاصات أكثر من غيره.", "The cut-out style is the one I use most."), L("مي ك. · أسيوط", "Mai K. · Assiut")],
      ]),
      "faq-home.heading": L("أسئلة عن الحزمة", "About the pack"),
      ...questions("faq-home", [
        [L("هل أحتاج إلى خبرة في التصميم؟", "Do I need design experience?"), L("تحتاج إلى معرفة بسيطة بتغيير النص والصورة في برنامج التصميم.", "You need to know how to change text and a photo in a design program.")],
        [L("هل الخطوط مرفقة؟", "Are the fonts included?"), L("تجد أسماء الخطوط المستخدمة وروابطها في دليل الألوان.", "The colour guide lists the fonts used and where to find them.")],
        [L("هل الصور مرفقة؟", "Are the photos included?"), L("لا، تضع صورك في الإطارات المخصّصة لها.", "No. You place your own photos in the frames.")],
        [L("هل أستخدمها لأكثر من متجر؟", "Can I use it for more than one shop?"), L("تجد شروط الاستخدام في صفحة الحزمة.", "The pack's page gives its terms of use.")],
        [L("كيف أستلم الملفات؟", "How do I get the files?"), L("يصلك رابط التحميل على بريدك الإلكتروني بعد تأكيد الدفع.", "The download link is emailed to you once payment is confirmed.")],
      ]),
      "closing.top": L("اكتب عنوانك.", "Write the headline."),
      "closing.bottom": L("التصميم جاهز.", "The design is ready."),
      "closing.button": L("اشترِ الحزمة", "Get the pack"),
    },
    photos: { "hero.image": "scene-hero", "benefits.item.0.image": "scene-benefit-1", "benefits.item.1.image": "scene-benefit-2", "benefits.item.2.image": "scene-benefit-3" },
  },
  home: (section) => [
    section("hero", landingHero(), { layout: "poster", tone: "shelf" }),
    section("strip", textMarquee(), { size: "large", tone: "brand", separator: "star" }),
    section("benefits", imageRows(), { layout: "columns", marker: "number", ratio: "square", tone: "page" }),
    atBuy(section("buy", landingBuy(), { layout: "panel", tone: "shelf" })),
    section("files", features(), { layout: "bento", marker: "none" }),
    section("reviews", landingReviews(), { layout: "cards", tone: "page" }),
    section("faq-home", faq(), { layout: "columns" }),
    section("closing", landingClosing(), { layout: "center", tone: "dark" }),
    section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "shelf" }),
  ],
});
