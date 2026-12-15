/**
 * The gallery category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/gallery.md`): the 12 tree designs of
 * `designs/gallery/` as presets of three kit sections. Entry ids are the
 * design ids.
 *
 * Copy follows the `template-copywriter` rules: true for any store; no typed
 * handles, customer names or counts (the trees' `@yourstore`, «مريم», «٣
 * منتجات» are gone), and stock photos are never called customers' photos.
 * Follow links are the store's own social link (`network`), never typed.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import type { KitBlock } from "../../compose";
import { galleryGrid } from "../../sections/gallery-grid";
import { galleryShopLook } from "../../sections/gallery-shop-look";
import { gallerySlider } from "../../sections/gallery-slider";
import { bi } from "../../snippets/i18n";
import type { LibraryEntry } from "../types";

const photo = (n: number) => photoSlot("photo", n);
const ALL = "/products";

const GALLERY_WORDS = ["gallery", "photos", "معرض", "صور", "معرض صور"];
const words = (...more: string[]): readonly string[] => [...GALLERY_WORDS, ...more];

const ALT = bi("صورة من المتجر", "A photo from the store");
const photos = (from: number, count: number, extra: Record<string, unknown> = {}): KitBlock[] =>
  Array.from({ length: count }, (_, i) => ({ type: "photo", settings: { image: photo(from + i), image_alt: ALT, ...extra } }));

const CAPTIONS: [string, string][] = [["عن قرب", "Up close"], ["في الاستخدام", "In use"], ["التفاصيل", "The details"], ["من كل زاوية", "From every angle"], ["لكل يوم", "For every day"], ["من اختياراتنا", "Our picks"]];

const spots = (at: readonly (readonly [number, number])[]): KitBlock[] => at.map(([x, y]) => ({ type: "spot", settings: { x, y } }));

export const GALLERY_ENTRIES: readonly LibraryEntry[] = [
  {
    id: "gallery-feed", category: "gallery", kit: "gallery-grid",
    name: bi("شبكة إنستجرام", "Instagram grid"),
    make: () => galleryGrid(),
    settings: {
      layout: "grid", columns: 4, columns_phone: 2, ratio: "square", gap: "tight", corners: "soft", network: "instagram",
      heading: bi("تابعنا على إنستجرام", "Follow us on Instagram"), button: bi("تابعنا", "Follow"),
    },
    blocks: photos(0, 8),
    keywords: words("instagram", "feed", "social", "follow", "إنستجرام", "انستا", "تابعنا", "سوشيال"),
  },
  {
    id: "gallery-mosaic", category: "gallery", kit: "gallery-grid",
    name: bi("صورة عريضة وبطاقة", "Lookbook mosaic"),
    make: () => galleryGrid(),
    settings: {
      layout: "mosaic", ratio: "square", gap: "roomy", corners: "round", network: "none",
      eyebrow: bi("مختارات الموسم", "Season picks"),
      heading: bi("من مجموعتنا", "From our collection"),
      line: bi("نظرة أقرب على قطع مختارة من المتجر.", "A closer look at chosen pieces from the store."),
      button: bi("تسوّق المجموعة", "Shop the collection"), link: ALL,
    },
    blocks: photos(0, 4),
    keywords: words("lookbook", "mosaic", "collection", "campaign", "مجموعة", "موزاييك", "حملة", "إطلالات"),
  },
  {
    id: "gallery-polaroids", category: "gallery", kit: "gallery-grid",
    name: bi("صور مطبوعة متدرجة", "Polaroid photos"),
    make: () => galleryGrid(),
    settings: {
      layout: "grid", columns: 5, columns_phone: 2, ratio: "square", gap: "normal", frame: "print", stagger: true, tone: "shelf", network: "none",
      heading: bi("لقطات من المتجر", "Snapshots from the store"),
    },
    blocks: photos(3, 5),
    keywords: words("polaroid", "prints", "snapshots", "community", "بولارويد", "لقطات", "صور مطبوعة"),
  },
  {
    id: "gallery-strip", category: "gallery", kit: "gallery-grid",
    name: bi("شريط صور", "Photo strip"),
    make: () => galleryGrid(),
    settings: {
      layout: "strip", columns: 6, columns_phone: 3, ratio: "portrait", gap: "none", corners: "round", network: "instagram",
      heading: bi("", ""),
    },
    blocks: photos(0, 6),
    keywords: words("strip", "divider", "instagram", "row", "شريط", "فاصل", "إنستجرام", "صف صور"),
  },
  {
    id: "gallery-captioned", category: "gallery", kit: "gallery-grid",
    name: bi("شبكة بتعليقات", "Captioned grid"),
    make: () => galleryGrid(),
    settings: {
      layout: "grid", columns: 3, columns_phone: 2, ratio: "portrait", gap: "roomy", corners: "round", network: "none",
      eyebrow: bi("مختارات", "Picks"),
      heading: bi("نظرة أقرب على منتجاتنا", "A closer look at our products"),
    },
    blocks: CAPTIONS.map(([ar, en], i) => ({ type: "photo", settings: { image: photo(i), image_alt: bi(ar, en), caption: bi(ar, en), link: ALL } })),
    keywords: words("captions", "lookbook", "grid", "minimal", "تعليقات", "عناوين", "شبكة"),
  },
  {
    id: "gallery-slider", category: "gallery", kit: "gallery-slider",
    name: bi("صورة كبيرة وصور مصغّرة", "Lookbook slider"),
    make: () => gallerySlider(),
    settings: { ratio: "wide", nav: "thumbs", autoplay: false, interval: 5 },
    blocks: photos(0, 6),
    keywords: words("slider", "carousel", "thumbnails", "campaign", "lookbook", "سلايدر", "صور مصغرة", "حملة", "شرائح"),
  },
  {
    id: "gallery-prints", category: "gallery", kit: "gallery-grid",
    name: bi("صور فورية", "Instant prints"),
    make: () => galleryGrid(),
    settings: {
      layout: "grid", columns: 5, columns_phone: 2, ratio: "square", gap: "roomy", frame: "print", stagger: true, tone: "shelf", align: "center", network: "none",
      heading: bi("صور من المتجر", "Photos from the store"),
    },
    blocks: photos(2, 5),
    keywords: words("prints", "polaroid", "playful", "wall", "صور فورية", "مطبوعة", "حائط صور"),
  },
  {
    id: "gallery-bento", category: "gallery", kit: "gallery-grid",
    name: bi("بينتو إنستجرام", "Bento feed"),
    make: () => galleryGrid(),
    settings: {
      layout: "bento", ratio: "square", gap: "normal", corners: "round", network: "instagram",
      heading: bi("صورنا على إنستجرام", "Our photos on Instagram"),
      line: bi("تابع أحدث صورنا.", "See our latest photos."),
      button: bi("تابعنا", "Follow"),
    },
    blocks: photos(0, 5),
    keywords: words("bento", "instagram", "tiles", "brand", "بينتو", "إنستجرام", "مربعات"),
  },
  {
    id: "gallery-side", category: "gallery", kit: "gallery-grid",
    name: bi("نص بجانب الصور", "Side feed"),
    make: () => galleryGrid(),
    settings: {
      layout: "side", columns: 3, columns_phone: 3, ratio: "square", gap: "normal", corners: "soft", network: "instagram",
      eyebrow: bi("إنستجرام", "Instagram"),
      heading: bi("صوّرها وأشِر إلينا", "Snap it and tag us"),
      line: bi("شارك صورتك مع منتجاتنا وأشِر إلى حساب المتجر.", "Share your photo with our products and tag the store."),
      button: bi("تابعنا", "Follow us"),
    },
    blocks: photos(0, 6),
    keywords: words("instagram", "hashtag", "tag us", "feed", "إنستجرام", "هاشتاج", "منشن"),
  },
  {
    id: "gallery-social-strip", category: "gallery", kit: "gallery-grid",
    name: bi("شريط صور السوشيال", "Social photo strip"),
    make: () => galleryGrid(),
    settings: {
      layout: "grid", columns: 6, columns_phone: 3, ratio: "square", gap: "tight", corners: "square", align: "center", network: "instagram",
      heading: bi("من صفحتنا على إنستجرام", "From our Instagram"),
      line: bi("تابع صفحتنا لترى الجديد أولًا.", "Follow our page to see what's new first."),
      button: bi("تابعنا", "Follow us"),
    },
    blocks: photos(0, 6),
    keywords: words("social", "instagram", "strip", "row", "سوشيال", "إنستجرام", "صف صور"),
  },
  {
    id: "gallery-shoppable", category: "gallery", kit: "gallery-shop-look",
    name: bi("صورة بأرقام ومنتجات", "Shoppable photo"),
    make: () => galleryShopLook(),
    settings: {
      pins: "numbers", list: "boxed", photo_side: "start", ratio: "portrait",
      image: photo(0), image_alt: bi("صورة المنتجات", "Products photo"),
      eyebrow: bi("من الصورة", "In the photo"),
      heading: bi("كل ما في الصورة", "Everything in the photo"),
      line: bi("اختر القطعة التي تعجبك وأضفها إلى السلة مباشرة.", "Pick the piece you like and add it straight to your cart."),
      items: { source: "featured", limit: 3 },
    },
    blocks: spots([[34, 28], [62, 56], [24, 74]]),
    keywords: words("shoppable", "shop the look", "numbers", "products", "تسوق من الصورة", "منتجات الصورة", "أرقام"),
  },
  {
    id: "gallery-shop-look", category: "gallery", kit: "gallery-shop-look",
    name: bi("تسوّق الصورة بالنقط", "Shop the look with dots"),
    make: () => galleryShopLook(),
    settings: {
      pins: "products", list: "rows", photo_side: "start", ratio: "portrait",
      image: photo(0), image_alt: bi("صورة المنتجات", "Products photo"),
      eyebrow: bi("تسوّق الصورة", "Shop the photo"),
      heading: bi("كل ما في الصورة", "Everything in the photo"),
      line: bi("اضغط على أي نقطة في الصورة لترى القطعة وسعرها، وأضفها إلى السلة مباشرة.", "Tap any dot on the photo to see the piece and its price, and add it straight to your cart."),
      button: bi("تسوّق الكل", "Shop all"), link: ALL,
      items: { source: "newest", limit: 3 },
    },
    blocks: spots([[34, 30], [64, 54], [28, 74]]),
    keywords: words("shop the look", "hotspots", "dots", "shoppable", "تسوق اللوك", "نقط", "نقاط", "تسوق من الصورة"),
  },
];
