/**
 * Mawja's demo store and its own content (`mawja`, the swimwear niche's
 * native theme, no pack): Marsa, a swimwear shop of burkinis, swimsuits,
 * kids' swimwear and beach cover-ups.
 *
 * Photos: generated with Codex on 2026-12-16 from the niche's brief
 * (`.editions-inbox/14-wave-14-new-niches/swimwear/codex/photo-brief.md`, for
 * `docs/systems/editions-photos.md`, "swimwear"), with the theme's palette
 * (navy, sea blue, sea salt, sand, a touch of coral) and the sensitive-trade
 * rule: garments only as flat lays from above or folded, never on a body,
 * mannequin or model, modest and non-suggestive; scenes are beach still lifes
 * with no people. Every image checked by eye (no people or body parts, no
 * text or marks, white packshot backgrounds). In library-media
 * `editions/swimwear/`: twelve 1:1 flat-lay packshots on white (three per
 * category), the sea from a white terrace (`scene-hero-wide`, and its phone
 * crop `scene-hero-tall`), the four category tiles (`scene-tile-1` … `-4`,
 * 3:4; `scene-tile-3-v2` and `straw-beach-bag-v2` are re-makes: the first tile
 * showed a toddler swim brief and the first bag packshot added a bikini and
 * towels), the wide sea and sand (`scene-banner`, 21:9) and the beach bag
 * (`scene-story`, 4:5; also the About page's photo). No photo is used twice
 * on the home.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * about the garments and the catalogue only; no body or fit claims, no sun
 * protection or fabric performance claims, no delivery, returns, ratings or
 * counts. `sold90` only orders the best sellers; it is never shown. No React
 * here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore } from "../library-template";

export const NICHE = "swimwear";
const P = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Marsa's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("بوركيني ومايوهات وملابس للشاطئ", "Burkinis, swimsuits and beachwear"),
    L("المقاسات والخامة في صفحة كل منتج", "Sizes and fabric on every product page"),
    L("تواصل معنا لأي سؤال عن المقاس", "Contact us with any question about sizes"),
  ],
  hero: {
    alt: L("بحر فيروزي من شرفة بيضاء، ومنشفة وقبعة من القش على السور", "A turquoise sea from a white terrace, a towel and a straw hat on the wall"),
    eyebrow: L("للبحر وحمام السباحة", "For the sea and the pool"),
    title: L("مايوهات وبوركيني", "Swimwear and burkinis"),
    line: L("بوركيني ومايوهات للكبار والأطفال، وملابس وحقائب للشاطئ.", "Burkinis and swimsuits for adults and children, with beach cover-ups and bags."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("اختر القسم الذي تبحث عنه.", "Pick the section you are looking for."),
  },
  products: {
    primary: {
      title: L("الأكثر طلبًا", "Most ordered"),
      line: L("القطع التي يختارها العملاء أكثر.", "The pieces customers choose most."),
    },
  },
  // The wide sea band (the kit's banner slots).
  banner: {
    alt: L("بحر فيروزي ورمال فاتحة، ومنشفتان مطويتان على الطرفين", "A turquoise sea and pale sand, a folded towel at each end"),
    title: L("من المايوه إلى المنشفة", "From swimsuit to towel"),
    line: L("مايوهات وبوركيني وقطع للشاطئ في مكان واحد.", "Swimwear, burkinis and beach pieces in one place."),
    cta: L("تصفّح المنتجات", "Browse products"),
  },
  story: {
    alt: L("حقيبة من القش فيها بوركيني مطوي ومنشفة ونظارة شمس على الرمل", "A straw bag holding a folded burkini, a towel and sunglasses on the sand"),
    eyebrow: L("للشاطئ", "For the beach"),
    title: L("حقيبة البحر", "The beach bag"),
    text: L(
      "حقائب من القش ومناشف وقطع خفيفة تُلبس فوق المايوه، لتجهيز يوم البحر.",
      "Straw bags, towels and light cover-ups to pack for a day at the sea.",
    ),
    cta: L("تسوّق ملابس الشاطئ", "Shop beachwear"),
  },
  trust: [
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("المقاسات والتفاصيل في صفحة كل منتج.", "Sizes and details on every product page.") },
    { title: L("للكبار والأطفال", "For adults and children"), line: L("بوركيني ومايوهات وملابس سباحة للأطفال.", "Burkinis, swimsuits and children's swimwear.") },
    { title: L("اسألنا قبل الطلب", "Ask before you order"), line: L("تواصل معنا لأي سؤال عن المقاس أو الخامة.", "Contact us with any question about size or fabric.") },
  ],
  newsletter: {
    title: L("جديد الموسم", "New this season"),
    line: L("رسالة عن المايوهات والقطع الجديدة في المتجر.", "A letter about new swimwear and pieces in the shop."),
  },
  footer: { line: L("مرسى: بوركيني ومايوهات وملابس للشاطئ للكبار والأطفال.", "Marsa: burkinis, swimsuits and beachwear for adults and children.") },
  about: {
    line: L("متجر ملابس بحر للكبار والأطفال.", "A swimwear shop for adults and children."),
    alt: L("حقيبة من القش فيها بوركيني مطوي ومنشفة على الرمل", "A straw bag with a folded burkini and a towel on the sand"),
    title: L("ملابس البحر لكل العائلة", "Swimwear for the whole family"),
    text: L(
      "في مرسى نبيع البوركيني والمايوهات وملابس السباحة للأطفال وقطعًا للشاطئ.\nولكل قطعة صفحة بصورها ومقاساتها وخامتها.",
      "At Marsa we sell burkinis, swimsuits, children's swimwear and beach pieces.\nEvery piece has a page with its photos, sizes and fabric.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن المقاسات أو عن أي قطعة.", "Ask us about sizes or any piece."),
  },
  faq: {
    line: L("المقاسات والطلبات.", "Sizes and orders."),
    items: [
      { question: L("كيف أختار المقاس؟", "How do I choose my size?"), answer: L("المقاسات المتاحة في صفحة كل قطعة، ويمكنك سؤالنا قبل الطلب.", "Each piece's sizes are on its page, and you can ask us before you order.") },
      { question: L("كيف أعتني بالمايوه؟", "How do I care for my swimwear?"), answer: L("تجد طريقة العناية في صفحة كل منتج.", "Care instructions are on each product's page.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-tall") }, story: scene("story"), banner: scene("banner") },
};

const catalogue = demoStore({
  name: L("مرسى", "Marsa"),
  description: L("بوركيني ومايوهات وملابس للشاطئ للكبار والأطفال.", "Burkinis, swimsuits and beachwear for adults and children."),
  categories: [
    ["burkinis", "بوركيني", "Burkinis", scene("tile-1")],
    ["swimsuits", "مايوهات", "Swimsuits", scene("tile-2")],
    ["kids-swimwear", "ملابس سباحة للأطفال", "Kids' swimwear", scene("tile-3-v2")],
    ["beach", "للشاطئ", "For the beach", scene("tile-4")],
  ],
  // Best sellers (`sold90`): the navy burkini, the navy swimsuit, the straw bag and the teal burkini (the main grid);
  // then the skirted swimsuit, the kaftan, the black burkini and the swim shorts (the library grid). The 3rd category,
  // the kids' swimwear in the home's carousel, holds none of those eight.
  products: [
    ["navy-burkini", "burkinis", "بوركيني كحلي بغطاء رأس", "Navy hooded burkini", P("navy-burkini"), 1650, { sold90: 610, isFeatured: true }],
    ["navy-one-piece", "swimsuits", "مايوه قطعة واحدة كحلي", "Navy one-piece swimsuit", P("navy-one-piece"), 1100, { sold90: 540 }],
    ["straw-beach-bag", "beach", "حقيبة شاطئ من القش", "Straw beach bag", P("straw-beach-bag-v2"), 700, { sold90: 470 }],
    ["teal-wave-burkini", "burkinis", "بوركيني فيروزي بنقشة موج", "Teal wave-print burkini", P("teal-wave-burkini"), 1850, { sold90: 420 }],
    ["coral-skirted-swimsuit", "swimsuits", "مايوه مرجاني بتنورة", "Coral skirted swimsuit", P("coral-skirted-swimsuit"), 1250, { sold90: 360 }],
    ["white-beach-kaftan", "beach", "قفطان شاطئ أبيض من الكتان", "White linen beach kaftan", P("white-beach-kaftan"), 950, { sold90: 300 }],
    ["black-coral-burkini", "burkinis", "بوركيني أسود بحواف مرجانية", "Black burkini with coral piping", P("black-coral-burkini"), 1750, { sold90: 260 }],
    ["striped-swim-shorts", "swimsuits", "شورت سباحة مقلّم للرجال", "Men's striped swim shorts", P("striped-swim-shorts"), 550, { sold90: 210 }],
    ["striped-beach-towel", "beach", "منشفة شاطئ مقلّمة", "Striped beach towel", P("striped-beach-towel"), 450, { sold90: 170 }],
    ["kids-zip-swimsuit", "kids-swimwear", "مايوه أطفال بأكمام طويلة وسحّاب", "Kids' long-sleeve zip swimsuit", P("kids-zip-swimsuit"), 650, { sold90: 130 }],
    ["girls-ruffle-swim-set", "kids-swimwear", "طقم سباحة للبنات بكشكشة", "Girls' ruffle swim set", P("girls-ruffle-swim-set"), 750, { sold90: 100 }],
    ["kids-wave-shorts", "kids-swimwear", "شورت سباحة أطفال بنقشة موج", "Kids' wave-print swim shorts", P("kids-wave-shorts"), 350, { sold90: 80 }],
  ],
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
