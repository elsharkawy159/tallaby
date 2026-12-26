/**
 * Naghma's demo store and its own copy: audio files (music, effects, voice and
 * audiobooks) sold as downloads. Usage rights are the seller's to state, so
 * the copy only says where to read them. Covers are drawn
 * (`library-media/editions/audio-files/`). No React here.
 */
import { L } from "../../designs/_kit";
import { deliverySteps, DELIVERY_QUESTIONS, ownCopy } from "../_digital";
import { digitalDemo } from "../_digital-store";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const PHOTO_FOLDER = "audio-files";
const about = editionPhoto(PHOTO_FOLDER, "scene-about");

export const OWN = ownCopy({
  "tracks.heading": L("آخر ما أُضيف إلى القائمة", "Latest on the list"),
  "tracks.line": L("افتح أي ملف لتعرف مدته وصيغته.", "Open any file to see its length and format."),
});

export const CONTENT: LookDefaults = {
  announcement: [L("ملفات صوتية بصيغتي WAV وMP3", "Audio files in WAV and MP3")],
  hero: {
    title: L("صوت يناسب كل مشروع", "Sound for every project"),
    line: L("مقطوعات ومؤثرات وتعليق صوتي وكتب مسموعة، تُحمَّل على جهازك.", "Music, effects, voice-over and audiobooks to download on your device."),
    cta: L("تصفّح الأصوات", "Browse the audio"),
    alt: L("موجة صوتية", "A sound wave"),
  },
  categories: { title: L("اختر نوع الصوت", "Pick a kind of sound"), line: L("للفيديو والبودكاست والاستماع.", "For video, podcasts and listening.") },
  products: { primary: { title: L("أحدث المجموعات", "Newest packs"), line: L("ملفات مرتّبة ومسمّاة.", "Files in order, each one named.") } },
  story: {
    title: L("اعرف ما ستسمعه", "Know what you will hear"),
    text: L("تذكر صفحة كل ملف عدد المقاطع ومدتها وصيغتها وشروط استخدامها، لتختار ما يناسب عملك.", "Each file's page gives the number of tracks, their length, their format and the terms of use, so you can choose what fits your work."),
    cta: L("كل الملفات", "All files"),
    alt: L("سماعة رأس وميكروفون وأسطوانة", "Headphones, a microphone and a record"),
  },
  features: deliverySteps(L("من السلة إلى مشروعك", "From the cart to your project"), { title: L("استخدم الملف", "Use the file"), line: L("ضعه في برنامج المونتاج أو استمع إليه من هاتفك.", "Drop it into your editing program, or listen on your phone.") }),
  newsletter: { title: L("أصوات جديدة في بريدك", "New sounds in your inbox"), line: L("رسالة عند إضافة مجموعة جديدة.", "A message when a new pack is added.") },
  footer: { line: L("ملفات صوتية للفيديو والبودكاست والاستماع.", "Audio files for video, podcasts and listening.") },
  about: {
    title: L("مكتبة أصوات مرتّبة", "A tidy library of sound"),
    line: L("مقطوعات ومؤثرات وكتب مسموعة.", "Music, effects and audiobooks."),
    alt: L("سماعة رأس وميكروفون وأسطوانة", "Headphones, a microphone and a record"),
    text: L(
      "نقدّم ملفات صوتية لصنّاع الفيديو والبودكاست ولمحبّي الاستماع، مقسّمة حسب النوع ومسمّاة بوضوح.\nوتجد في صفحة كل ملف مدته وصيغته وشروط استخدامه.",
      "We offer audio files for video makers, podcasters and listeners, sorted by kind and clearly named.\nEach file's page gives its length, its format and its terms of use.",
    ),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن أي ملف أو صيغة.", "Ask us about any file or format.") },
  faq: {
    line: L("الاستخدام والدفع والتحميل.", "Use, payment and downloads."),
    items: [
      { question: L("هل أستخدم الملف في مشروع تجاري؟", "Can I use a file in commercial work?"), answer: L("تجد شروط الاستخدام في صفحة كل ملف، فاقرأها قبل الشراء.", "Each file's page gives its terms of use. Read them before you buy.") },
      ...DELIVERY_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { about, story: about },
};

export const DEMO = digitalDemo({
  folder: PHOTO_FOLDER,
  name: L("نغمة", "Naghma"),
  description: L("مقطوعات ومؤثرات وكتب مسموعة.", "Music, effects and audiobooks."),
  categories: [
    ["music", "مقطوعات", "Music"],
    ["effects", "مؤثرات صوتية", "Sound effects"],
    ["voice", "تعليق صوتي", "Voice-over"],
    ["audiobooks", "كتب مسموعة", "Audiobooks"],
    ["nature", "أصوات الطبيعة", "Nature sounds"],
  ],
  items: [
    ["warm-strings", "music", "أوتار دافئة", "Warm strings", 240, "ثماني مقطوعات وترية بصيغة WAV.", "Eight string pieces in WAV."],
    ["interface-clicks", "effects", "نقرات الواجهات", "Interface clicks", 130, "ستون صوتًا قصيرًا للتطبيقات.", "Sixty short sounds for apps."],
    ["rain-on-roof", "nature", "مطر على السطح", "Rain on the roof", 90, "ثلاثة تسجيلات طويلة للمطر.", "Three long recordings of rain."],
    ["podcast-openers", "music", "مقدمات بودكاست", "Podcast openers", 180, "اثنتا عشرة مقدمة قصيرة.", "Twelve short openers."],
    ["recorded-greetings", "voice", "جُمل ترحيب مسجّلة", "Recorded greetings", 160, "عشرون جملة ترحيب للرد الآلي.", "Twenty greeting lines for phone menus."],
    ["city-sounds", "effects", "أصوات المدينة", "City sounds", 150, "شوارع ومحطات وأسواق.", "Streets, stations and markets."],
    ["oud-evening", "music", "عود منفرد", "Solo oud", 220, "ست مقطوعات عود بصيغة WAV.", "Six oud pieces in WAV."],
    ["sea-waves", "nature", "أمواج البحر", "Sea waves", 90, "تسجيلات من الشاطئ ومن الصخور.", "Recordings from the beach and the rocks."],
    ["harbour-tales", "audiobooks", "حكايات الميناء", "Harbour tales", 110, "أربع قصص قصيرة مسموعة.", "Four short stories read aloud."],
    ["desert-letters", "audiobooks", "رسائل من الصحراء", "Letters from the desert", 125, "رواية قصيرة مقسّمة إلى فصول.", "A short novel, split into chapters."],
    ["bedtime-stories", "audiobooks", "قصص مسموعة للأطفال", "Children's audio stories", 95, "عشر حكايات قصيرة.", "Ten short tales."],
    ["number-voice", "voice", "أرقام وأيام مسجّلة", "Recorded numbers and days", 120, "أرقام وأيام وشهور بملفات منفصلة.", "Numbers, days and months in separate files."],
    ["film-hits", "effects", "مؤثرات انتقال", "Transition effects", 140, "أربعون صوت انتقال للمونتاج.", "Forty transition sounds for editing."],
    ["forest-birds", "nature", "طيور الغابة", "Forest birds", 85, "تسجيلات صباحية من الغابة.", "Morning recordings from the forest."],
  ],
});
