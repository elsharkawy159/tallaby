/**
 * The hero category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/hero.md`): the 18 tree designs of
 * `designs/hero/` as presets of five kit sections. Entry ids are the design
 * ids, so the AI, the docs and "Switch look" keep their names.
 *
 * Copy follows the `template-copywriter` rules: true for any store, no
 * ratings, counts, offers or promised services (the trees' "4.8 customer
 * rating", stars and "Offers" links are gone). Photos are slots
 * (`stock:photo:n`), resolved for the store's industry on insert.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { heroEditorial } from "../../sections/hero-editorial";
import { heroFull } from "../../sections/hero-full";
import { heroMosaic } from "../../sections/hero-mosaic";
import { heroSlideshow } from "../../sections/hero-slideshow";
import { heroSplit } from "../../sections/hero-split";
import { bi } from "../../snippets/i18n";
import type { KitBlock } from "../../compose";
import type { LibraryEntry } from "../types";

const photo = (n: number) => photoSlot("photo", n);
const ALL = "/products";
const NEWEST = "/products?sort=newest";
const POPULAR = "/products?sort=popularity";
const ABOUT = "/about";

/** Words every hero shares, Arabic (formal and everyday) and English. */
const HERO_WORDS = ["hero", "banner", "first screen", "واجهة", "الواجهة", "بانر", "أول الشاشة"];
const words = (...more: string[]): readonly string[] => [...HERO_WORDS, ...more];

type SlideCopy = { eyebrow?: [string, string]; heading?: [string, string]; line?: [string, string]; button?: [string, string]; link?: string; button2?: [string, string]; link2?: string; alt: [string, string] };
const slide = (n: number, c: SlideCopy): KitBlock => ({
  type: "slide",
  settings: {
    image: photo(n),
    image_alt: bi(...c.alt),
    ...(c.eyebrow && { eyebrow: bi(...c.eyebrow) }),
    ...(c.heading && { heading: bi(...c.heading) }),
    ...(c.line && { line: bi(...c.line) }),
    ...(c.button && c.link && { button: bi(...c.button), link: c.link }),
    ...(c.button2 && c.link2 && { button2: bi(...c.button2), link2: c.link2 }),
  },
});

const tile = (n: number, caption: [string, string], link?: string): KitBlock => ({
  type: "tile",
  settings: { image: photo(n), image_alt: bi(...caption), caption: bi(...caption), ...(link && { link }) },
});

export const HERO_ENTRIES: readonly LibraryEntry[] = [
  // Split: copy beside one photo.
  {
    id: "hero-split", category: "hero", kit: "hero-split",
    name: bi("صورة ولوح ملوّن", "Split hero"),
    make: () => heroSplit(),
    settings: {
      media_side: "end", frame: "bleed", tone: "shelf", image_shape: "fill", eyebrow_style: "text",
      eyebrow: bi("المجموعة الجديدة", "New collection"),
      heading: bi("مختارة بعناية", "Carefully chosen"),
      line: bi("قطع مختارة بعناية، لكل قطعة تفاصيلها.", "Carefully chosen pieces, each with its own details."),
      button: bi("تسوّق المجموعة", "Shop the collection"), link: ALL,
      button2: bi("قصتنا", "Our story"), link2: ABOUT, button2_style: "quiet",
      image: photo(0), image_alt: bi("صورة من المجموعة", "A photo from the collection"),
    },
    keywords: words("split", "half", "photo and text", "panel", "مقسوم", "نصين", "صورة ونص", "صورة وكلام"),
  },
  {
    id: "hero-halves", category: "hero", kit: "hero-split",
    name: bi("نص الشاشة", "Split screen"),
    make: () => heroSplit(),
    settings: {
      media_side: "end", frame: "panel", tone: "brand", image_shape: "fill", eyebrow_style: "badge",
      eyebrow: bi("مجموعة الموسم", "Season collection"),
      heading: bi("منتجات مختارة لكل يوم", "Chosen products for every day"),
      line: bi("منتجات مختارة بمواصفات واضحة لكل يوم.", "Chosen products with clear specs, for every day."),
      button: bi("تسوّق الآن", "Shop now"), link: ALL,
      button2: bi("وصل حديثًا", "New in"), link2: NEWEST, button2_style: "outline",
      image: photo(1), image_alt: bi("صورة الحملة", "Campaign photo"),
    },
    keywords: words("split screen", "brand colour", "bold", "campaign", "نص الشاشة", "لون المتجر", "حملة"),
  },
  {
    id: "hero-classic", category: "hero", kit: "hero-split",
    name: bi("واجهة كلاسيك", "Classic hero"),
    make: () => heroSplit(),
    settings: {
      media_side: "end", frame: "panel", tone: "shelf", image_shape: "arch", accent_shape: true, eyebrow_style: "badge",
      eyebrow: bi("موسم جديد", "New season"),
      heading: bi("كل ما تحتاجه، في مكان واحد", "Everything you need, in one place"),
      line: bi("منتجات مختارة بعناية، بصور ومواصفات واضحة.", "Carefully picked products with clear photos and specs."),
      button: bi("تسوّق الآن", "Shop now"), link: ALL,
      button2: bi("وصل حديثًا", "New in"), link2: NEWEST, button2_style: "outline",
      image: photo(0), image_alt: bi("صورة المنتج", "Product photo"),
    },
    keywords: words("classic", "arch", "rounded photo", "كلاسيك", "قوس", "صورة دائرية"),
  },
  {
    id: "hero-product", category: "hero", kit: "hero-split",
    name: bi("منتج ببطاقة", "Product with tag"),
    make: () => heroSplit(),
    settings: {
      media_side: "end", frame: "panel", tone: "page", image_shape: "stage", eyebrow_style: "badge",
      eyebrow: bi("منتج مميز", "Featured product"),
      heading: bi("اسم المنتج المميز هنا", "Your featured product"),
      line: bi("اكتب هنا ما يميز المنتج في سطرين: الخامة والمقاس والاستخدام.", "Say what makes the product special in two lines: material, size and use."),
      button: bi("اطلب الآن", "Order now"), link: ALL,
      button2: bi("كل التفاصيل", "Full details"), link2: ALL, button2_style: "quiet",
      tag_kicker: bi("جديد", "New"), tag_title: bi("وصل حديثًا", "Just in"), tag_line: bi("متوفر الآن", "Available now"),
      image: photo(3), image_alt: bi("صورة المنتج", "Product photo"),
    },
    blocks: [
      { type: "highlight", settings: { value: bi("الخامة", "Material"), label: bi("اكتبها هنا", "Add it here") } },
      { type: "highlight", settings: { value: bi("المقاسات", "Sizes"), label: bi("اكتبها هنا", "Add them here") } },
      { type: "highlight", settings: { value: bi("الألوان", "Colours"), label: bi("اكتبها هنا", "Add them here") } },
    ],
    keywords: words("product", "launch", "one product", "tag", "highlights", "منتج", "إطلاق", "منتج واحد", "مميزات"),
  },
  // Full: copy over one wide photo, a video or a plain panel.
  {
    id: "hero-fullbleed", category: "hero", kit: "hero-full",
    name: bi("صورة بعرض الشاشة", "Full-bleed photo"),
    make: () => heroFull(),
    settings: {
      media: "image", align: "start", height: "banner", frame: "bleed",
      eyebrow: bi("المجموعة الجديدة", "The new collection"),
      heading: bi("تفاصيل هادئة لكل يوم", "Quiet details for every day"),
      line: bi("خامات مختارة وقطع سهلة التنسيق.", "Chosen materials and pieces that are easy to pair."),
      button: bi("تسوّق الآن", "Shop now"), link: ALL,
      button2: bi("اكتشف الجديد", "See what's new"), link2: NEWEST, button2_style: "quiet",
      image: photo(0), image_alt: bi("صورة الواجهة", "Hero photo"),
    },
    keywords: words("full width", "full bleed", "big photo", "photo", "صورة كبيرة", "عرض الشاشة", "صورة بعرض الصفحة"),
  },
  {
    id: "hero-video", category: "hero", kit: "hero-full",
    name: bi("فيديو بعرض الشاشة", "Full-width video"),
    make: () => heroFull(),
    settings: {
      media: "video", align: "center", height: "banner", frame: "bleed",
      eyebrow: bi("المجموعة الجديدة", "The new collection"),
      heading: bi("تصميم هادئ لكل يوم", "Quiet design for every day"),
      line: bi("قطع مختارة بعناية لكل يوم.", "Carefully chosen pieces for every day."),
      button: bi("تسوّق الآن", "Shop now"), link: ALL,
      button2: bi("اكتشف الجديد", "See what's new"), link2: NEWEST, button2_style: "quiet",
      image: photo(0), image_alt: bi("صورة الواجهة", "Hero photo"),
    },
    keywords: words("video", "background video", "mp4", "full width", "فيديو", "خلفية فيديو", "فيديو في الخلفية"),
  },
  {
    id: "hero-banner", category: "hero", kit: "hero-full",
    name: bi("بانر بعداد", "Image banner with countdown"),
    make: () => heroFull(),
    settings: {
      media: "image", align: "start", height: "banner", frame: "bleed",
      eyebrow: bi("موسم جديد", "New season"),
      heading: bi("تشكيلة الموسم الجديد", "The new season's range"),
      line: bi("قطع مختارة للاستخدام اليومي.", "Chosen pieces for everyday use."),
      button: bi("تسوّق المجموعة", "Shop the collection"), link: ALL,
      button2: bi("وصل حديثًا", "New in"), link2: NEWEST, button2_style: "outline",
      strip_title: bi("جديد المتجر", "New in store"),
      strip_line: bi("تابع أحدث المنتجات أولًا بأول.", "Keep up with the newest products."),
      strip_caption: bi("يبدأ خلال", "Starts in"),
      strip_button: bi("اكتشف الجديد", "See what's new"), strip_link: NEWEST,
      image: photo(0), image_alt: bi("صورة الواجهة", "Hero photo"),
    },
    keywords: words("countdown", "launch", "timer", "strip", "عداد", "عد تنازلي", "إطلاق", "شريط"),
  },
  {
    id: "hero-search", category: "hero", kit: "hero-full",
    name: bi("بحث أولًا", "Search hero"),
    make: () => heroFull(),
    settings: {
      media: "image", align: "center", height: "auto", frame: "panel", tone: "shelf", search: true,
      heading: bi("عمّ تبحث اليوم؟", "What are you looking for today?"),
      line: bi("", ""),
      search_placeholder: bi("اكتب اسم المنتج", "Type a product name"),
    },
    keywords: words("search", "search box", "catalogue", "practical", "بحث", "خانة بحث", "ابحث"),
  },
  // Slideshow: slides, one at a time.
  {
    id: "hero-carousel", category: "hero", kit: "hero-slideshow",
    name: bi("بانرات متحركة", "Banner carousel"),
    make: () => heroSlideshow(),
    settings: { style: "overlay", height: "screen", controls: "bar", autoplay: true, interval: 6 },
    blocks: [
      slide(0, { eyebrow: ["وصل حديثًا", "Just in"], heading: ["الموسم الجديد وصل", "The new season is here"], line: ["قطع مختارة بعناية لكل يوم.", "Carefully chosen pieces for every day."], button: ["تسوّق الجديد", "Shop new in"], link: NEWEST, alt: ["صورة الحملة الأولى", "First campaign photo"] }),
      slide(1, { eyebrow: ["الأكثر مبيعًا", "Best sellers"], heading: ["الأكثر طلبًا في المتجر", "Most ordered in the store"], line: ["تصفّح المنتجات التي يطلبها العملاء أكثر.", "Browse the products customers order most."], button: ["تصفّح الأكثر مبيعًا", "See best sellers"], link: POPULAR, alt: ["صورة الحملة الثانية", "Second campaign photo"] }),
      slide(2, { eyebrow: ["مختارات", "Picks"], heading: ["قطع مختارة لك", "Picks for you"], line: ["تشكيلة مختارة من أحدث القطع في المتجر.", "A chosen range of the newest pieces in the store."], button: ["تسوّق المختارات", "Shop the picks"], link: ALL, alt: ["صورة الحملة الثالثة", "Third campaign photo"] }),
    ],
    keywords: words("carousel", "slider", "slides", "slideshow", "سلايدر", "شرائح", "بانرات متحركة"),
  },
  {
    id: "hero-carousel-images", category: "hero", kit: "hero-slideshow",
    name: bi("صور متحركة", "Photo carousel"),
    make: () => heroSlideshow(),
    settings: { style: "image", height: "banner", controls: "bar", autoplay: true, interval: 5 },
    blocks: [
      slide(0, { alt: ["الصورة الأولى", "First photo"] }),
      slide(1, { alt: ["الصورة الثانية", "Second photo"] }),
      slide(2, { alt: ["الصورة الثالثة", "Third photo"] }),
    ],
    keywords: words("carousel", "slider", "photos only", "images", "سلايدر", "صور", "صور متحركة", "صور بدون كلام"),
  },
  {
    id: "hero-carousel-panel", category: "hero", kit: "hero-slideshow",
    name: bi("سلايدر بلوح فاتح", "Panel carousel"),
    make: () => heroSlideshow(),
    settings: { style: "panel", height: "banner", controls: "sides", autoplay: true, interval: 5 },
    blocks: [
      slide(0, { heading: ["منتجات مختارة بعناية", "Carefully chosen products"], line: ["صور ومواصفات واضحة لكل منتج.", "Clear photos and specs for every product."], button: ["تسوّق الآن", "Shop now"], link: ALL, button2: ["اعرف أكثر", "Learn more"], link2: ABOUT, alt: ["صورة الشريحة الأولى", "First slide photo"] }),
      slide(1, { heading: ["وصل حديثًا", "Just in"], line: ["أحدث المنتجات في المتجر، في مكان واحد.", "The newest products in the store, in one place."], button: ["تسوّق الجديد", "Shop new in"], link: NEWEST, button2: ["كل المنتجات", "All products"], link2: ALL, alt: ["صورة الشريحة الثانية", "Second slide photo"] }),
      slide(2, { heading: ["مختارات للاستخدام اليومي", "Picks for everyday use"], line: ["منتجات عملية للاستخدام اليومي.", "Practical products for everyday use."], button: ["تصفّح المختارات", "See the picks"], link: ALL, button2: ["عن المتجر", "About the store"], link2: ABOUT, alt: ["صورة الشريحة الثالثة", "Third slide photo"] }),
    ],
    keywords: words("carousel", "slider", "panel", "arrows", "سلايدر", "شرائح", "لوح فاتح", "أسهم"),
  },
  {
    id: "hero-thumbs", category: "hero", kit: "hero-slideshow",
    name: bi("شرائح بعنوان عريض", "Bold slideshow"),
    make: () => heroSlideshow(),
    settings: { style: "overlay", height: "banner", controls: "bar", autoplay: true, interval: 6, numbers: true, button_shape: "pill", uppercase_en: true },
    blocks: [
      slide(0, { eyebrow: ["ألوان جديدة", "New colours"], heading: ["ألوان لكل ذوق", "Colours for every taste"], line: ["درجات هادئة لكل يوم وألوان جريئة للمناسبات.", "Soft everyday shades and bold colours for occasions."], button: ["تسوّق الآن", "Shop now"], link: ALL, alt: ["صورة الشريحة الأولى", "First slide photo"] }),
      slide(1, { eyebrow: ["المجموعة الجديدة", "The new drop"], heading: ["تصميمات جديدة", "New designs"], line: ["اختيارات جديدة لهذا الموسم.", "Fresh picks for this season."], button: ["تسوّق الجديد", "Shop new in"], link: NEWEST, alt: ["صورة الشريحة الثانية", "Second slide photo"] }),
      slide(2, { eyebrow: ["أطقم", "Sets"], heading: ["قطع تتناسق معًا", "Pieces that go together"], line: ["نسّق أكثر من قطعة في إطلالة واحدة.", "Pair several pieces into one look."], button: ["تسوّق الأطقم", "Shop sets"], link: ALL, alt: ["صورة الشريحة الثالثة", "Third slide photo"] }),
    ],
    keywords: words("slideshow", "bold", "slide number", "colours", "شرائح", "عنوان عريض", "رقم الشريحة", "ألوان"),
  },
  // Editorial: the heading is the picture.
  {
    id: "hero-inline", category: "hero", kit: "hero-editorial",
    name: bi("كلام وصور صغيرة", "Inline type"),
    make: () => heroEditorial(),
    settings: {
      layout: "inline", tone: "page",
      eyebrow: bi("تشكيلة الموسم", "The season's edit"),
      meta: bi("منتجات مختارة بعناية", "Hand-picked products"),
      heading: bi("كل ما تستخدمه", "Everything you use"),
      heading_mid: bi("كل يوم،", "every day,"),
      heading_end: bi("في مكان واحد.", "in one place."),
      line: bi("تفاصيل وصور واضحة لكل منتج.", "Clear details and photos for every product."),
      button: bi("ابدأ التسوق", "Start shopping"), link: ALL,
      image: photo(0), image_2: photo(1), image_alt: bi("", ""),
    },
    blocks: [
      { type: "chip", settings: { label: bi("وصل حديثًا", "New in"), link: NEWEST } },
      { type: "chip", settings: { label: bi("الأكثر مبيعًا", "Best sellers"), link: POPULAR } },
      { type: "chip", settings: { label: bi("كل المنتجات", "All products"), link: ALL } },
      { type: "chip", settings: { label: bi("من نحن", "About us"), link: ABOUT } },
    ],
    keywords: words("typography", "editorial", "big heading", "quick links", "عنوان كبير", "تحريري", "روابط سريعة"),
  },
  {
    id: "hero-poster", category: "hero", kit: "hero-editorial",
    name: bi("بوستر", "Poster"),
    make: () => heroEditorial(),
    settings: {
      layout: "poster", tone: "brand",
      eyebrow: bi("مجموعة الموسم", "The season drop"),
      meta: bi("وصل حديثًا", "New in"),
      heading: bi("الموسم الجديد وصل", "The new season is here"),
      line: bi("قطع جديدة بخامات وتفاصيل مختارة.", "New pieces with chosen materials and details."),
      button: bi("اكتشف المجموعة", "Explore the collection"), link: ALL,
      sticker_top: bi("مجموعة", "Fresh"), sticker_big: bi("جديدة", "NEW"), sticker_bottom: bi("لهذا الموسم", "this season"),
      image: photo(2), image_alt: bi("صورة الحملة", "Campaign photo"),
    },
    keywords: words("poster", "drop", "campaign", "sticker", "brand colour", "بوستر", "حملة", "ملصق", "لون المتجر"),
  },
  // Mosaic: several photos, or the featured product.
  {
    id: "hero-ticket", category: "hero", kit: "hero-mosaic",
    name: bi("حملات بتذكرة", "Ticket campaigns"),
    make: () => heroMosaic(),
    settings: {
      layout: "ticket", numbered: true,
      eyebrow: bi("مجموعة الموسم", "Season edit"),
      heading: bi("ألوان هادئة لكل يوم", "Soft colours for every day"),
      line: bi("", ""),
      button: bi("تسوّق المجموعة", "Shop the collection"), link: ALL,
      image: photo(0), image_alt: bi("صورة الحملة", "Campaign photo"),
    },
    blocks: [tile(1, ["وصل حديثًا", "New in"], NEWEST), tile(2, ["الأكثر مبيعًا", "Best sellers"], POPULAR)],
    keywords: words("campaigns", "ticket", "tiles", "three photos", "حملات", "تذكرة", "مربعات", "ثلاث صور"),
  },
  {
    id: "hero-collage", category: "hero", kit: "hero-mosaic",
    name: bi("كولاج", "Editorial collage"),
    make: () => heroMosaic(),
    settings: {
      layout: "collage", numbered: true,
      eyebrow: bi("حكاية الموسم", "The season story"),
      heading: bi("قطع تتناسق معًا", "Pieces that go together"),
      line: bi("نسّقها معًا أو مع ما لديك بالفعل.", "Pair them together or with what you already have."),
      button: bi("تسوّق الإطلالة", "Shop the look"), link: ALL,
      image: photo(0), image_alt: bi("القطعة الأولى", "The first piece"), caption: bi("القطعة الأولى", "The first piece"),
    },
    blocks: [tile(1, ["القطعة الثانية", "The second piece"]), tile(2, ["القطعة الثالثة", "The third piece"])],
    keywords: words("collage", "lookbook", "captions", "three photos", "كولاج", "إطلالة", "تعليقات", "ثلاث صور"),
  },
  {
    id: "hero-bento", category: "hero", kit: "hero-mosaic",
    name: bi("بينتو", "Bento hero"),
    make: () => heroMosaic(),
    settings: {
      layout: "bento",
      eyebrow: bi("وصل جديد", "Just in"),
      heading: bi("منتجات مختارة لكل يوم", "Chosen products for every day"),
      line: bi("تصفّح الجديد واختر ما يناسبك.", "Browse what's new and pick what suits you."),
      button: bi("تسوّق الآن", "Shop now"), link: ALL,
      image: photo(0), image_alt: bi("صورة الحملة", "Campaign photo"),
      note_value: bi("تفاصيل واضحة", "Clear details"), note_line: bi("صور ومواصفات لكل منتج", "Photos and specs for every product"),
    },
    keywords: words("bento", "tiles", "featured product", "grid", "بينتو", "مربعات", "منتج مميز"),
  },
  {
    id: "hero-big-word", category: "hero", kit: "hero-mosaic",
    name: bi("كلمة كبيرة", "Big word"),
    make: () => heroMosaic(),
    settings: { layout: "word", word: bi("جديد", "NEW"), add: bi("اطلب الآن", "Order now") },
    keywords: words("big word", "product", "launch", "poster", "buy", "كلمة كبيرة", "منتج", "إطلاق", "اشتري"),
  },
];
