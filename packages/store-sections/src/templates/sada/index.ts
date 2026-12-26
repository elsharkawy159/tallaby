/**
 * Sada (`sada`, «صدى», an echo): a landing theme that sells one sound pack for
 * video makers (ROADMAP F-163). Built, not released.
 *
 * A dark studio panel up front and dark bands through a light page. Violet
 * `#5b2a86` carries the buy buttons on light ground; lavender shelf `#ece4f5`,
 * night ink `#1a1026`, mint `#3fd6a8` only in the drawings and the strip's
 * accents. Alexandria over Readex Pro.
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

const KEY = "sada";

export const SADA = digitalLanding({
  key: KEY,
  name: L("صدى", "Sada"),
  description: L(
    "صفحة هبوط لمكتبة مؤثرات صوتية واحدة: لوحة داكنة كاستوديو التسجيل، وشريط بأنواع الأصوات، ولوحة شراء داكنة.",
    "A landing page for one sound effects library: a dark panel like a recording studio, a strip of sound kinds, and a dark buy panel.",
  ),
  style: ["bold", "luxe"],
  sortOrder: 1950,
  palette: ["#1a1026", "#5b2a86", "#3fd6a8", "#ece4f5"],
  colors: { primary: "#5b2a86", secondary: "#ece4f5", background: "#fdfcff", foreground: "#1a1026", muted: "#5d526b", border: "#d9cde6", accent: "#3fd6a8" },
  fonts: { heading: "Alexandria", body: "Readex Pro" },
  radius: 14,
  containerMaxWidth: 1360,
  productStage: { ratio: "1:1", fit: "cover", background: "#1a1026", padding: 0 },
  motionLevel: "refined",
  productPage: { gallery: "end", thumbs: "bottom", surface: "card", band: "shelf" },
  card: "framed",
  header: "bar",
  footer: "brand",
  demo: digitalDemo({
    folder: landingFolder(KEY),
    name: L("صدى", "Sada"),
    description: L("مكتبات مؤثرات صوتية لصنّاع الفيديو.", "Sound effects libraries for video makers."),
    categories: [["libraries", "مكتبات المؤثرات", "Sound libraries"], ["singles", "مجموعات صغيرة", "Small sets"]],
    items: [
      ["video-sound-library", "libraries", "مكتبة مؤثرات الفيديو", "Video sound library", 390, "أربعمئة مؤثر صوتي بصيغة WAV في ثمانية مجلدات.", "Four hundred sound effects in WAV, in eight folders."],
      ["ambience-library", "libraries", "مكتبة أصوات الأماكن", "Places library", 290, "ستون تسجيلًا لشوارع ومقاهٍ ومكاتب.", "Sixty recordings of streets, cafés and offices."],
      ["transitions-set", "singles", "أصوات الانتقال", "Transitions set", 110, "خمسون صوتًا قصيرًا بين المشاهد.", "Fifty short sounds for between scenes."],
      ["paper-sounds-set", "singles", "أصوات الورق", "Paper sounds", 80, "طيّ وتمزيق وتقليب صفحات.", "Folding, tearing and turning pages."],
    ],
  }),
  copy: {
    announcement: L("٤٠٠ مؤثر صوتي بصيغة WAV", "400 sound effects in WAV"),
    hero: { title: L("الصوت الذي ينقص مشهدك", "The sound your scene is missing"), line: L("مكتبة مؤثرات مرتّبة في مجلدات ومسمّاة بوضوح، تصل فيها إلى الصوت من اسمه.", "A library of effects in tidy folders, clearly named so you can find a sound by what it is.") },
    newsletter: { title: L("أصوات جديدة في بريدك", "New sounds in your inbox"), line: L("رسالة عند إضافة مكتبة جديدة.", "A message when a new library is added.") },
    footer: L("مكتبات مؤثرات صوتية لصنّاع الفيديو.", "Sound effects libraries for video makers."),
    about: {
      title: L("مؤثرات تصل إليها من اسمها", "Effects you find by name"),
      line: L("مجلدات واضحة وتسجيلات نظيفة.", "Clear folders and clean recordings."),
      text: L("نجمع مؤثرات صوتية لصنّاع الفيديو والبودكاست، ونقسّمها إلى مجلدات حسب الاستخدام.\nوتجد في صفحة كل مكتبة عدد الملفات وصيغتها وشروط استخدامها.", "We collect sound effects for video makers and podcasters, and sort them into folders by use.\nEach library's page gives its number of files, their format and the terms of use."),
    },
    aboutAlt: L("ميكروفون وسماعة رأس وموجة صوت", "A microphone, headphones and a sound wave"),
    contact: L("اسألنا عن أي مكتبة أو صيغة.", "Ask us about any library or format."),
    question: { question: L("بأي صيغة تأتي الملفات؟", "What format are the files?"), answer: L("ملفات WAV بدقة 48 kHz، وتفتح في برامج المونتاج.", "WAV files at 48 kHz, which open in editing programs.") },
    own: {
      "hero.stars": L("★ ٤٫٨ من ٥ (٢٦٠ صانع محتوى)", "★ 4.8 out of 5 (260 creators)"),
      "hero.tick_1": L("٤٠٠ ملف", "400 files"),
      "hero.tick_2": L("WAV بدقة 48 kHz", "WAV at 48 kHz"),
      "hero.tick_3": L("٨ مجلدات", "8 folders"),
      "hero.image_alt": L("سماعة رأس أمام موجات صوت ملوّنة", "Headphones in front of coloured sound waves"),
      ...rows("strip.phrase", ["text"], [[L("انتقالات", "Transitions")], [L("خطوات", "Footsteps")], [L("أبواب", "Doors")], [L("مطر", "Rain")], [L("نقرات", "Clicks")], [L("سيارات", "Cars")]]),
      "benefits.heading": L("مكتبة يسهل البحث فيها", "A library that is easy to search"),
      ...rows("benefits.item", ["title", "text", "image_alt"], [
        [L("مجلد لكل استخدام", "A folder for each use"), L("انتقالات وأماكن وأشياء وواجهات، كل نوع وحده.", "Transitions, places, objects and interfaces, each kind on its own."), L("مجلدات ملوّنة", "Coloured folders")],
        [L("أسماء تصف الصوت", "Names that say what it is"), L("اسم الملف يذكر الصوت ومدته.", "The file name gives the sound and its length."), L("قائمة ملفات بموجات صوت", "A file list with sound waves")],
        [L("بداية نظيفة", "Clean starts"), L("يبدأ كل ملف مع الصوت مباشرة دون فراغ.", "Every file starts on the sound, with no silence before it."), L("مسار مونتاج عليه مقاطع صوت", "An editing timeline with audio clips")],
      ]),
      "buy.line": L("المكتبة كاملة مع فهرس بأسماء الملفات.", "The full library, with an index of file names."),
      ...rows("buy.include", ["text", "amount"], [
        [L("انتقالات وحركة", "Transitions and motion"), L("١٢٠", "120")],
        [L("أماكن", "Places"), L("٨٠", "80")],
        [L("أشياء وخطوات", "Objects and footsteps"), L("١٤٠", "140")],
        [L("واجهات ونقرات", "Interfaces and clicks"), L("٦٠", "60")],
      ]),
      "buy.note": L("يصلك رابط التحميل بالبريد الإلكتروني بعد تأكيد الدفع.", "The download link comes by email once payment is confirmed."),
      "uses.heading": L("لأي مشروع؟", "What is it for?"),
      ...rows("uses.feature", ["title", "line"], [
        [L("فيديو قصير", "Short video"), L("انتقالات ونقرات سريعة.", "Quick transitions and clicks.")],
        [L("بودكاست", "Podcast"), L("أصوات أماكن خلف الحديث.", "Places behind the talk.")],
        [L("ألعاب وتطبيقات", "Games and apps"), L("أصوات واجهات قصيرة.", "Short interface sounds.")],
      ]),
      "reviews.heading": L("من غرف المونتاج", "From the editing room"),
      ...rows("reviews.review", ["text", "by"], [
        [L("أكتب اسم الصوت في البحث فأجده دون فتح عشرة ملفات.", "I type the sound I want and find it without opening ten files."), L("مروان ص. · القاهرة", "Marwan S. · Cairo")],
        [L("أصوات الخطوات على الرخام والخشب والرمل أفادتني كثيرًا.", "The footsteps on marble, wood and sand were a real help."), L("دينا ل. · الإسكندرية", "Dina L. · Alexandria")],
        [L("الفهرس وفّر عليّ ترتيب الملفات بنفسي.", "The index saved me from sorting the files myself."), L("طارق و. · المنيا", "Tarek W. · Minya")],
      ]),
      "faq-home.heading": L("أسئلة عن المكتبة", "About the library"),
      ...questions("faq-home", [
        [L("هل تعمل الملفات في برنامجي؟", "Will the files work in my program?"), L("تفتح ملفات WAV في برامج المونتاج المعروفة على الحاسوب والهاتف.", "WAV files open in common editing programs on computers and phones.")],
        [L("ما شروط الاستخدام؟", "What are the terms of use?"), L("تجدها في صفحة المكتبة، فاقرأها قبل الشراء.", "They are on the library's page. Read them before you buy.")],
        [L("كم حجم المكتبة؟", "How big is the library?"), L("نحو 900 MB موزّعة على ثمانية ملفات مضغوطة.", "About 900 MB, split into eight zipped files.")],
        [L("هل فيها موسيقى؟", "Is there any music?"), L("لا، المكتبة مؤثرات صوتية فقط.", "No. The library is sound effects only.")],
        [L("كيف أستلم الملفات؟", "How do I get the files?"), L("يصلك رابط التحميل على بريدك الإلكتروني بعد تأكيد الدفع.", "The download link is emailed to you once payment is confirmed.")],
      ]),
      "closing.top": L("المشهد جاهز.", "The scene is cut."),
      "closing.bottom": L("أضف الصوت.", "Add the sound."),
      "closing.button": L("اشترِ المكتبة", "Get the library"),
    },
    photos: { "hero.image": "scene-hero", "benefits.item.0.image": "scene-benefit-1", "benefits.item.1.image": "scene-benefit-2", "benefits.item.2.image": "scene-benefit-3" },
  },
  home: (section) => [
    section("hero", landingHero(), { layout: "panel", tone: "dark" }),
    section("strip", textMarquee(), { size: "large", tone: "page", separator: "dot" }),
    section("benefits", imageRows(), { layout: "columns", marker: "number", ratio: "landscape", tone: "page" }),
    atBuy(section("buy", landingBuy(), { layout: "panel", tone: "dark" })),
    section("uses", features(), { layout: "columns", marker: "check", columns: 3 }),
    section("reviews", landingReviews(), { layout: "lead", tone: "shelf" }),
    section("faq-home", faq(), { layout: "split" }),
    section("closing", landingClosing(), { layout: "center", tone: "brand" }),
    section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
  ],
});
