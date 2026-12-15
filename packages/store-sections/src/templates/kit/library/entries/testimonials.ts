/**
 * The testimonials category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/testimonials.md`): the 14 tree designs of
 * `designs/testimonials/` as presets of two kit sections. Entry ids are the
 * design ids, so the AI, the docs and "Switch look" keep their names.
 *
 * The reviews are demo text the seller replaces with real customer words
 * (Liquid has no store reviews to read). Following `template-copywriter`:
 * short, about the products and the shopping in general, no delivery times
 * or other promises, plain first names, no faces (avatars are initials,
 * photos are product slots). No typed rating, count or "verified buyer": the
 * trees' "4.8 from 2,312 reviews" and fixed bars are gone; a summary is worked
 * out from the reviews shown, and `verified_text` stays empty. A price shows
 * only for a product the seller picks (the trees' typed prices are gone).
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { testimonials } from "../../sections/testimonials";
import { testimonialsChat } from "../../sections/testimonials-chat";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

const photo = (n: number) => photoSlot("photo", n);
const ALL = "/products";

/** Demo reviews: [name, city, rating, quote], Arabic then English. */
const REVIEWS: readonly { name: [string, string]; place: [string, string]; rating: number; quote: [string, string] }[] = [
  { name: ["مريم", "Mariam"], place: ["القاهرة", "Cairo"], rating: 5, quote: ["المنتج مثل الصور تمامًا، والتغليف كان مرتبًا.", "Just like the photos, and neatly packed."] },
  { name: ["عمر", "Omar"], place: ["الإسكندرية", "Alexandria"], rating: 5, quote: ["سألت عن المقاس قبل الطلب، وساعدوني في اختيار الأنسب.", "I asked about the size before ordering, and they helped me choose."] },
  { name: ["نور", "Nour"], place: ["الجيزة", "Giza"], rating: 4, quote: ["جودة أفضل مما توقعت بهذا السعر.", "Better quality than I expected for the price."] },
  { name: ["يوسف", "Youssef"], place: ["المنصورة", "Mansoura"], rating: 5, quote: ["ثاني طلب لي من المتجر، والتجربة سهلة في كل مرة.", "My second order here, and it is easy every time."] },
  { name: ["سلمى", "Salma"], place: ["أسيوط", "Assiut"], rating: 5, quote: ["الخامة ممتازة واللون مطابق للصورة.", "Great material, and the colour matches the photo."] },
  { name: ["كريم", "Karim"], place: ["طنطا", "Tanta"], rating: 4, quote: ["الطلب من الموقع كان سهلًا وواضحًا.", "Ordering on the site was quick and clear."] },
];

/** Product names for reviews that show a product (the seller picks real ones). */
const PRODUCTS: readonly [string, string][] = [["الطقم الكلاسيك", "Classic set"], ["الحقيبة اليومية", "Everyday bag"], ["العلبة الهدية", "Gift box"], ["الإصدار الجديد", "New edition"]];

type ReviewOpts = { photo?: number; product?: number; quote?: boolean; place?: boolean };
/** Review `i` of `REVIEWS` as a block; `photo` adds a product photo slot, `product` a product name and link. */
const review = (i: number, o: ReviewOpts = {}): KitBlock => {
  const r = REVIEWS[i]!;
  const settings: Record<string, unknown> = { name: bi(...r.name), rating: r.rating };
  if (o.quote !== false) settings.quote = bi(...r.quote);
  if (o.place !== false) settings.place = bi(...r.place);
  if (o.photo !== undefined) Object.assign(settings, { image: photo(o.photo), image_alt: o.product !== undefined ? bi(...PRODUCTS[o.product]!) : bi("صورة المنتج", "Product photo") });
  if (o.product !== undefined) Object.assign(settings, { product_title: bi(...PRODUCTS[o.product]!), link: ALL });
  return { type: "review", settings };
};
const reviews = (from: number, to: number, o: (i: number) => ReviewOpts = () => ({})): KitBlock[] =>
  Array.from({ length: to - from }, (_, k) => review(from + k, o(k)));

/** The section's defaults spelled out, so each entry reads as the whole look. */
const BASE: KitSettings = {
  layout: "grid", columns: 3, card: "paper", media: "none", summary: "none", tone: "page", align: "start",
  show_stars: true, show_initials: true, quote_icon: false, others: "hide",
};

const TESTI_WORDS = ["testimonials", "reviews", "customer reviews", "آراء", "آراء العملاء", "تقييمات", "ريفيوهات"];
const words = (...more: string[]): readonly string[] => [...TESTI_WORDS, ...more];

const entry = (id: string, name: [string, string], settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "testimonials", kit: "testimonials", name: bi(...name), make: () => testimonials(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const TESTIMONIALS_ENTRIES: readonly LibraryEntry[] = [
  // Grids of review cards
  entry("testimonials-classic", ["آراء كلاسيك", "Classic testimonials"],
    { tone: "shelf", heading: bi("آراء العملاء", "What customers say") },
    reviews(0, 3), words("classic", "cards", "three", "كلاسيك", "بطاقات")),
  entry("testimonials-ruled", ["اقتباسات بخطوط رفيعة", "Ruled quotes"],
    { layout: "ruled", eyebrow: bi("آراء العملاء", "Customer reviews"), heading: bi("ما يقوله العملاء", "What customers say"), show_initials: false },
    reviews(0, 3), words("ruled", "minimal", "lines", "بسيط", "خطوط")),
  entry("testimonials-wall", ["حائط الآراء", "Review wall"],
    { layout: "wall", align: "center", heading: bi("آراء العملاء", "What customers say"), button: bi("كل المنتجات", "All products"), link: ALL },
    reviews(0, 6), words("wall", "many", "columns", "حائط", "كثير")),
  entry("testimonials-photos", ["آراء بالصور", "Photo reviews"],
    { columns: 4, media: "photo", heading: bi("آراء بالصور", "Reviews with photos") },
    reviews(0, 4, (k) => ({ photo: k + 2 })), words("photos", "pictures", "ugc", "صور", "آراء بالصور")),
  entry("testimonials-products", ["تقييمات بالمنتج", "Product reviews"],
    { columns: 4, card: "bordered", media: "product-chip", eyebrow: bi("آراء العملاء", "Customer reviews"), heading: bi("آراء في منتجاتنا", "Reviews of our products"), button: bi("كل المنتجات", "All products"), link: ALL },
    reviews(0, 4, (k) => ({ photo: k, product: k })), words("product", "per product", "منتج", "تقييم منتج")),
  entry("testimonials-carousel", ["آراء بملخص التقييم", "Reviews with a rating"],
    { columns: 4, tone: "shelf", align: "center", media: "product-row", summary: "inline", heading: bi("آراء العملاء", "What customers say") },
    reviews(0, 4, (k) => ({ photo: k, product: k })), words("rating", "average", "product", "تقييم", "متوسط", "نجوم")),
  entry("testimonials-photo-cards", ["بطاقات آراء بالصور", "Photo review cards"],
    { columns: 2, tone: "brand", align: "center", media: "photo-side", heading: bi("آراء في منتجاتنا", "Reviews of our products") },
    reviews(1, 5, (k) => ({ photo: k + 1, product: k, place: false })), words("photo cards", "brand colour", "product", "صور", "لون المتجر")),
  entry("testimonials-videos", ["فيديوهات العملاء", "Video reviews"],
    { columns: 4, media: "video", show_stars: false, show_initials: false, eyebrow: bi("فيديو", "Video"), heading: bi("من العملاء", "From our customers") },
    reviews(0, 4, (k) => ({ photo: k + 4, product: k, quote: false, place: false })), words("video", "reels", "tiktok", "clips", "فيديو", "ريلز", "تيك توك")),
  // With a rating summary
  entry("testimonials-rating", ["ملخص التقييم", "Rating summary"],
    { columns: 1, summary: "column", eyebrow: bi("التقييمات", "Ratings"), heading: bi("آراء العملاء", "What customers say"), button: bi("كل المنتجات", "All products"), link: ALL },
    reviews(0, 2), words("rating", "summary", "bars", "average", "ملخص", "تقييم", "متوسط")),
  entry("testimonials-summary", ["توزيع التقييم", "Rating breakdown"],
    { columns: 2, card: "bordered", summary: "column", heading: bi("تقييمات العملاء", "Customer reviews"), button: bi("تسوّق الأكثر مبيعًا", "Shop best sellers"), link: "/products?sort=popularity" },
    reviews(0, 4), words("breakdown", "bars", "stars", "summary", "توزيع", "أشرطة", "نجوم")),
  entry("testimonials-bento", ["بينتو آراء", "Review bento"],
    { layout: "bento", summary: "tile", card: "tinted", heading: bi("آراء العملاء", "What customers say") },
    reviews(0, 3), words("bento", "tiles", "rating", "بينتو", "مربعات", "تقييم")),
  // One large quote
  entry("testimonials-spotlight", ["اقتباس كبير", "Spotlight quote"],
    { layout: "quote", tone: "shelf", quote_icon: true, others: "initials", heading: bi("رأي عميل", "A customer's word") },
    reviews(0, 5), words("spotlight", "quote", "one review", "اقتباس", "رأي واحد")),
  entry("testimonials-quote", ["رأي هادئ", "Quiet quote"],
    { layout: "quote", quote_icon: true, show_initials: false, heading: bi("آراء العملاء", "Customer reviews") },
    reviews(0, 1), words("quote", "calm", "minimal", "one review", "اقتباس", "هادئ", "رأي واحد")),
  // Chat
  {
    id: "testimonials-chat", category: "testimonials", kit: "testimonials-chat",
    name: bi("آراء كمحادثة", "Chat reviews"),
    make: () => testimonialsChat(),
    settings: { panel_side: "end", tone: "shelf", eyebrow: bi("من المحادثات", "From our chats"), heading: bi("رسائل من العملاء", "Messages from customers") },
    blocks: [
      { type: "message", settings: { from: "customer", name: bi(...REVIEWS[0]!.name), text: bi(...REVIEWS[0]!.quote), time: bi("١٠:٢٤ ص", "10:24") } },
      { type: "message", settings: { from: "store", text: bi("شكرًا لك، يسعدنا أن المنتج أعجبك.", "Thank you, we are glad you like it."), time: bi("١٠:٢٦ ص", "10:26") } },
      { type: "message", settings: { from: "customer", name: bi(...REVIEWS[1]!.name), text: bi(...REVIEWS[1]!.quote), time: bi("٢:٠٢ م", "14:02") } },
      { type: "message", settings: { from: "customer", name: bi(...REVIEWS[3]!.name), text: bi(...REVIEWS[3]!.quote), time: bi("٦:٤٥ م", "18:45") } },
    ],
    keywords: words("chat", "whatsapp", "messages", "محادثة", "واتساب", "رسائل"),
  },
];
