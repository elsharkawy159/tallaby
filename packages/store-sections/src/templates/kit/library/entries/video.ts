/**
 * The video category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/video.md`): the 10 tree designs of
 * `designs/video/` as presets of two kit sections. Entry ids are the design
 * ids. Presets carry no video link (the seller pastes theirs); posters are
 * photo slots.
 *
 * Copy follows the `template-copywriter` rules: no claims about the product
 * or the store (the trees' «بدون أدوات»، «في أقل من دقيقة»، «بعد شهر
 * استخدام»، «٣٠ ثانية» are gone), no typed lengths and no links to sites
 * that aren't the store's.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import type { KitBlock } from "../../compose";
import { videoFeature } from "../../sections/video-feature";
import { videoGallery } from "../../sections/video-gallery";
import { bi } from "../../snippets/i18n";
import type { LibraryEntry } from "../types";

const photo = (n: number) => photoSlot("photo", n);
const ALL = "/products";

const VIDEO_WORDS = ["video", "youtube", "tiktok", "فيديو", "يوتيوب", "تيك توك"];
const words = (...more: string[]): readonly string[] => [...VIDEO_WORDS, ...more];

const points = (...texts: [string, string][]): KitBlock[] => texts.map(([ar, en]) => ({ type: "point", settings: { text: bi(ar, en) } }));
const videos = (titles: [string, string][]): KitBlock[] => titles.map(([ar, en], i) => ({ type: "video", settings: { title: bi(ar, en), poster: photo(i) } }));

export const VIDEO_ENTRIES: readonly LibraryEntry[] = [
  {
    id: "video-wide", category: "video", kit: "video-feature",
    name: bi("فيديو بعرض الصفحة", "Wide video"),
    make: () => videoFeature(),
    settings: {
      layout: "stack", ratio: "wide", tone: "page", frame: "bleed",
      heading: bi("شاهد المنتج عن قرب", "See the product up close"),
      button: bi("تسوّق الآن", "Shop now"), link: ALL,
      poster: photo(0),
    },
    keywords: words("wide", "demo", "player", "عريض", "عرض المنتج", "مشغل"),
  },
  {
    id: "video-cinema", category: "video", kit: "video-feature",
    name: bi("غلاف سينمائي", "Cinema band"),
    make: () => videoFeature(),
    settings: {
      layout: "stack", ratio: "wide", tone: "dark", frame: "bleed",
      eyebrow: bi("فيديو", "Video"),
      heading: bi("شاهد الجديد", "Watch what's new"),
      poster: photo(2),
    },
    keywords: words("cinema", "campaign", "dark", "brand film", "سينمائي", "حملة", "إعلان", "غامق"),
  },
  {
    id: "video-shop", category: "video", kit: "video-feature",
    name: bi("تسوّق من الفيديو", "Shop the video"),
    make: () => videoFeature(),
    settings: {
      layout: "stack", ratio: "wide", tone: "page", frame: "bleed",
      eyebrow: bi("تسوّق من الفيديو", "Shop the video"),
      heading: bi("كل ما في الفيديو", "Everything in the video"),
      show_products: true, items: { source: "featured", limit: 4 },
      poster: photo(1),
    },
    keywords: words("shop the video", "products", "shoppable", "تسوق من الفيديو", "منتجات", "اشتري"),
  },
  {
    id: "video-split", category: "video", kit: "video-feature",
    name: bi("فيديو ونص", "Video beside text"),
    make: () => videoFeature(),
    settings: {
      layout: "side", media_side: "end", ratio: "portrait", tone: "page", frame: "bleed",
      eyebrow: bi("فيديو قصير", "Short video"),
      heading: bi("شاهد طريقة الاستخدام", "See how to use it"),
      line: bi("شاهد الفيديو لتعرف كل ما تحتاجه قبل الطلب.", "Watch the video to learn everything before you order."),
      button: bi("اطلب الآن", "Order now"), link: ALL,
      poster: photo(1),
    },
    blocks: points(["المنتج عن قرب", "The product up close"], ["طريقة الاستخدام خطوة بخطوة", "How to use it, step by step"], ["التفاصيل والمقاسات", "Details and sizes"]),
    keywords: words("how to", "points", "reels", "beside text", "طريقة الاستخدام", "شرح", "ريلز", "نقاط"),
  },
  {
    id: "video-film", category: "video", kit: "video-feature",
    name: bi("فيلم المتجر", "Brand film"),
    make: () => videoFeature(),
    settings: {
      layout: "side", media_side: "end", ratio: "landscape", tone: "brand", frame: "panel", button_style: "pill",
      eyebrow: bi("من المتجر", "From the store"),
      heading: bi("تعرّف على متجرنا", "Get to know our store"),
      button: bi("عن المتجر", "About us"), link: "/about",
      poster: photo(3),
    },
    keywords: words("brand film", "story", "about", "brand colour", "فيلم", "قصة المتجر", "عن المتجر", "لون المتجر"),
  },
  {
    id: "video-vertical", category: "video", kit: "video-feature",
    name: bi("فيديو طولي", "Vertical clip"),
    make: () => videoFeature(),
    settings: {
      layout: "side", media_side: "start", ratio: "story", tone: "page", frame: "bleed", button_style: "pill",
      eyebrow: bi("شاهده عن قرب", "See it up close"),
      heading: bi("تعرّف عليه عن قرب", "Get to know it up close"),
      button: bi("اطلبه الآن", "Order now"), link: ALL,
      poster: photo(2),
    },
    blocks: points(["الخامة عن قرب", "The material up close"], ["المقاسات على الطبيعة", "Real-life sizing"], ["كيف تستخدمه كل يوم", "How to use it every day"]),
    keywords: words("vertical", "reels", "shorts", "tiktok", "طولي", "ريلز", "شورتس", "تيك توك"),
  },
  {
    id: "video-chapters", category: "video", kit: "video-feature",
    name: bi("فيديو بفصول", "Chapters"),
    make: () => videoFeature(),
    settings: {
      layout: "chapters", media_side: "start", ratio: "wide", tone: "page", frame: "bleed",
      eyebrow: bi("مراجعة كاملة", "Full review"),
      heading: bi("المنتج بالتفصيل", "The product in detail"),
      poster: photo(0),
    },
    blocks: ([["0:00", "المقدمة", "Intro"], ["1:20", "التصميم والخامة", "Design and material"], ["3:45", "طريقة الاستخدام", "How to use it"], ["6:10", "العناية", "Care"], ["8:30", "الخلاصة", "Summary"]] as const).map(([time, ar, en]) => ({
      type: "chapter", settings: { time: bi(time, time), title: bi(ar, en) },
    })),
    keywords: words("chapters", "review", "tutorial", "long video", "فصول", "مراجعة", "شرح", "فيديو طويل"),
  },
  {
    id: "video-grid", category: "video", kit: "video-gallery",
    name: bi("شبكة فيديوهات", "Video grid"),
    make: () => videoGallery(),
    settings: {
      layout: "grid", columns: 3, tone: "page",
      eyebrow: bi("فيديوهات", "Videos"),
      heading: bi("شاهد قبل أن تشتري", "Watch before you buy"),
    },
    blocks: videos([["نظرة أولى", "First look"], ["كيف تختار المقاس", "How to pick a size"], ["مقارنة سريعة", "A quick comparison"]]),
    keywords: words("grid", "several videos", "reviews", "شبكة", "فيديوهات", "مراجعات"),
  },
  {
    id: "video-reels", category: "video", kit: "video-gallery",
    name: bi("ريلز", "Reels"),
    make: () => videoGallery(),
    settings: {
      layout: "reels", columns: 5, tone: "page", rail_phone: true,
      heading: bi("فيديوهات قصيرة", "Short videos"),
    },
    blocks: videos([["طريقة الاستخدام", "How to use it"], ["عن قرب", "Up close"], ["التفاصيل", "The details"], ["من كل زاوية", "From every angle"], ["وصل حديثًا", "Just in"]]),
    keywords: words("reels", "shorts", "instagram", "vertical", "ريلز", "شورتس", "إنستجرام", "فيديوهات قصيرة"),
  },
  {
    id: "video-playlist", category: "video", kit: "video-gallery",
    name: bi("قائمة فيديوهات", "Playlist"),
    make: () => videoGallery(),
    settings: {
      layout: "playlist", list: "end", tone: "page",
      heading: bi("دليل الفيديو", "Video guide"),
    },
    blocks: videos([["نظرة أولى", "First look"], ["أول استخدام", "First use"], ["نصائح الاستخدام", "Tips"], ["التنظيف والعناية", "Care and cleaning"]]),
    keywords: words("playlist", "guides", "series", "قائمة تشغيل", "دليل", "شروحات", "سلسلة"),
  },
];
