/**
 * Liwan's demo store and its own content (`liwan`, the third alternate
 * template of the `menswear` niche: galabeyas in the Egyptian and the Gulf
 * cut, kaftans, shawls and caps, linen sets, and sandals and slippers; no
 * niche pack).
 *
 * Photos: not generated yet. Their Codex prompts are in
 * `.editions-inbox/16-alternates/menswear-liwan/PROMPTS.md` (for
 * `docs/systems/editions-photos.md`), in the theme's palette (limestone,
 * sand, old brass, indigo, with white, grey, navy, beige, brown and olive
 * cloth). Packshots are one garment alone, folded or laid flat, at 3:4 on one
 * linen sand paper (`STAGE_SAND`), the product stage, shown whole. Scenes
 * show garments on wooden hangers along a rail in a sunlit courtyard or by a
 * mashrabiya, folded galabeyas on a wooden bench, cloth close up and sandals
 * on stone: never people, hands, mannequins or body forms, no text, labels or
 * logos, nothing religious. They go to
 * `library-media/editions/menswear-liwan/` (`editionPhoto`), never shared
 * with Zay, Tiraz or Hindam. Every photo must be checked by eye before use.
 * Slots: the hero is `scene-hero` (3:4, for the arch; no phone crop); the
 * categories' photos are `scene-tile-1..6` in category order; the season
 * board's four looks are `scene-look-1..4` (`photos.features`); the banner is
 * `scene-banner` (a bench of folded galabeyas, wide); the About page is
 * `scene-story`.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the garments, true for any traditional
 * menswear shop, simple MSA. It names no origin of a cloth (no "Egyptian
 * cotton": «مصري» here is only the name of a cut), no size range,
 * measurement, tailoring service, delivery or return term, and makes no
 * religious claim: the cloth and sizes are the seller's, on each product
 * page. No ratings, counts or services. No copy holds the theme's name
 * («ليوان»), which the Liquid checks forbid in section settings. No React
 * here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "menswear-liwan";
/**
 * Photos made again after the check by eye (2026-12-18): the sandals, the
 * slippers and the cap first came back as grids of many garments instead of
 * one item. Uploads never overwrite, so they use the `-2` file.
 */
const REMADE: Readonly<Record<string, string>> = {
  "brown-leather-sandals": "brown-leather-sandals-2",
  "black-leather-slippers": "black-leather-slippers-2",
  "tan-strap-sandals": "tan-strap-sandals-2",
  "white-embroidered-cap": "white-embroidered-cap-2",
};
const file = (name: string) => REMADE[name] ?? name;
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/** Liwan's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("جلابيات وقفاطين وأطقم كتان وصنادل للرجال", "Men's galabeyas, kaftans, linen sets and sandals")],
  hero: {
    alt: L("جلابيات بألوان هادئة على شمّاعات خشبية على حامل في فناء مشمس بجدار من الحجر", "Galabeyas in quiet colours on wooden hangers along a rail in a sunlit stone courtyard"),
    title: L("جلابيات وقفاطين وأطقم كتان", "Galabeyas, kaftans and linen sets"),
    line: L("جلابيات بقَصّة مصري وخليجي، وقفاطين وشيلان وطواقي وصنادل.", "Egyptian and Gulf cut galabeyas, kaftans, shawls, caps and sandals."),
    cta: L("تصفّح المجموعة", "Browse the collection"),
  },
  categories: {
    title: L("من الجلابية إلى الصندل", "From galabeya to sandals"),
    line: L("جلابيات وقفاطين وأطقم كتان وشيلان وطواقي وصنادل.", "Galabeyas, kaftans, linen sets, shawls, caps and sandals."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث الجلابيات والقفاطين في المتجر.", "The newest galabeyas and kaftans in the shop."),
    },
  },
  features: {
    title: L("لكل مناسبة وموسم", "For every occasion and season"),
    line: L("اختر المناسبة أو الموسم، ثم القطع التي تناسبه.", "Pick the occasion or the season, then the pieces that suit it."),
    items: [
      {
        title: L("الجمعة", "Friday"),
        line: L("جلابية بيضاء بقَصّة مصري، طاقية، شبشب جلد", "White Egyptian-cut galabeya, cap, leather slippers"),
        alt: L("جلابية بيضاء على شمّاعة خشبية معلّقة بجانب مشربية خشبية", "A white galabeya on a wooden hanger beside a wooden mashrabiya screen"),
      },
      {
        title: L("العيد", "Eid"),
        line: L("جلابية بقَصّة خليجي، شال خفيف، صندل جلد", "Gulf-cut galabeya, light shawl, leather sandals"),
        alt: L("جلابية بيج بياقة واقفة على شمّاعة خشبية أمام جدار من الحجر", "A beige galabeya with a standing collar on a wooden hanger against a stone wall"),
      },
      {
        title: L("الصيف", "Summer"),
        line: L("قفطان خفيف، طقم كتان، صندل بسيرين", "Light kaftan, linen set, two-strap sandals"),
        alt: L("قفطان فاتح على شمّاعة خشبية في ضوء الشمس وظل المشربية على الحائط", "A light kaftan on a wooden hanger in sunlight, a mashrabiya shadow on the wall"),
      },
      {
        title: L("الشتاء", "Winter"),
        line: L("جلابية رمادية، شال صوف، طاقية", "Grey galabeya, wool shawl, cap"),
        alt: L("شال صوف بني مطوي على مقعد خشبي بجانب جلابية رمادية معلّقة", "A brown wool shawl folded on a wooden bench beside a hanging grey galabeya"),
      },
    ],
  },
  banner: {
    alt: L("جلابيات مطوية بألوان هادئة فوق بعضها على مقعد خشبي في فناء", "Galabeyas in quiet colours folded in a stack on a wooden bench in a courtyard"),
    title: L("قطن وكتان وصوف", "Cotton, linen and wool"),
    line: L("جلابيات وقفاطين بألوان هادئة، للصيف والشتاء.", "Galabeyas and kaftans in quiet colours, for summer and winter."),
    cta: L("تسوّق كل القطع", "Shop all pieces"),
  },
  newsletter: {
    title: L("جديد الجلابيات والقفاطين", "New galabeyas and kaftans"),
    line: L("رسالة عند وصول تشكيلة جديدة إلى المتجر.", "A letter when a new range arrives in the shop."),
  },
  footer: { line: L("جلابيات وقفاطين وأطقم كتان وشيلان وصنادل رجالية.", "Men's galabeyas, kaftans, linen sets, shawls and sandals.") },
  about: {
    title: L("ملابس رجالية تقليدية", "Traditional menswear"),
    line: L("جلابيات وقفاطين وأطقم كتان وإكسسوارات.", "Galabeyas, kaftans, linen sets and accessories."),
    alt: L("أقمشة مطوية بألوان هادئة على طاولة خشبية بجانب مشربية", "Folded cloth in quiet colours on a wooden table beside a mashrabiya"),
    text: L(
      "نختار جلابيات بقَصّة مصري وخليجي، وقفاطين وأطقم كتان وشيلان وطواقي وصنادل للجمعة والعيد وكل يوم.\nوتجد قماش كل قطعة ومقاساتها في صفحتها، لتختار ما يناسبك.",
      "We choose Egyptian and Gulf cut galabeyas, kaftans, linen sets, shawls, caps and sandals for Friday, Eid and every day.\nEach piece's page has its cloth and sizes, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي قطعة أو مقاس.", "Ask us about any piece or size."),
  },
  faq: {
    line: L("القَصّات والمقاسات والطلبات.", "Cuts, sizes and orders."),
    items: [
      { question: L("كيف أختار مقاس الجلابية؟", "How do I choose my galabeya size?"), answer: L("اختر المقاس من صفحة المنتج، وتواصل معنا إذا احتجت إلى مساعدة.", "Choose your size on the product page, and contact us if you need help.") },
      {
        question: L("ما الفرق بين القَصّة المصري والخليجي؟", "What is the difference between the Egyptian and the Gulf cut?"),
        answer: L("القَصّة المصري واسعة بأكمام واسعة، والخليجي مستقيم بياقة واقفة. وتجد تفاصيل كل قطعة في صفحتها.", "The Egyptian cut is wide with wide sleeves; the Gulf cut is straight with a standing collar. Each piece's page has its details."),
      },
      { question: L("أين أجد قماش القطعة؟", "Where do I find a piece's cloth?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "seasons-cta": L("تسوّق", "Shop"),
    "guide-title": L("القَصّة والقماش", "Cut and cloth"),
    "guide-line": L("اختر القَصّة أولًا، ثم القماش المناسب للموسم.", "Pick the cut first, then the cloth for the season."),
    "guide-cta": L("تسوّق", "Shop"),
    "cut-1-name": L("قَصّة مصري", "Egyptian cut"),
    "cut-1-note": L("واسعة، بأكمام واسعة.", "Wide, with wide sleeves."),
    "cut-2-name": L("قَصّة خليجي", "Gulf cut"),
    "cut-2-note": L("مستقيمة، بياقة واقفة.", "Straight, with a standing collar."),
    "cut-3-name": L("قفطان", "Kaftan"),
    "cut-3-note": L("طويل، ومفتوح من الأمام.", "Long, and open at the front."),
    "cloths-title": L("الأقمشة", "Cloths"),
    "cloth-1-name": L("قطن", "Cotton"),
    "cloth-1-note": L("لكل يوم", "For every day"),
    "cloth-2-name": L("كتان", "Linen"),
    "cloth-2-note": L("للصيف", "For summer"),
    "cloth-3-name": L("صوف", "Wool"),
    "cloth-3-note": L("للشتاء", "For winter"),
  },
  photos: {
    hero: { wide: scene("hero") },
    banner: scene("banner"),
    story: scene("story"),
    features: [scene("look-1"), scene("look-2"), scene("look-3"), scene("look-4")],
  },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four (an Egyptian cut, a Gulf cut, a kaftan and a linen set or a
 * sandal in each); the shawls and caps come last, so the category row (the
 * 4th category) repeats none of the two grids.
 */
const pieces: Piece[] = [
  ["white-egyptian-galabeya", "egyptian", "جلابية بيضاء بقَصّة مصري", "White Egyptian-cut galabeya", 1450, "جلابية واسعة بأكمام واسعة وفتحة عند الرقبة.", "A wide galabeya with wide sleeves and a slit at the neck."],
  ["white-gulf-galabeya", "gulf", "جلابية بيضاء بقَصّة خليجي", "White Gulf-cut galabeya", 1750, "قَصّة مستقيمة بياقة واقفة وأزرار في الأمام.", "A straight cut with a standing collar and a buttoned front."],
  ["brown-kaftan", "kaftans", "قفطان بني بتطريز عند الرقبة", "Brown kaftan with an embroidered neck", 2200, "قفطان طويل بتطريز بنفس اللون حول الرقبة.", "A long kaftan with tone-on-tone embroidery around the neck."],
  ["white-linen-set", "linen-sets", "طقم كتان أبيض من قطعتين", "White two-piece linen set", 1600, "قميص طويل وسروال بنفس اللون.", "A long shirt and trousers in the same colour."],
  ["navy-embroidered-galabeya", "egyptian", "جلابية كحلي بياقة مطرزة", "Navy galabeya with an embroidered collar", 1650, "جلابية بقَصّة مصري وتطريز حول الرقبة.", "An Egyptian-cut galabeya with embroidery around the neck."],
  ["beige-gulf-galabeya", "gulf", "جلابية بيج بقَصّة خليجي", "Beige Gulf-cut galabeya", 1700, "جلابية بيج مستقيمة بياقة واقفة.", "A straight beige galabeya with a standing collar."],
  ["black-kaftan", "kaftans", "قفطان أسود مفتوح من الأمام", "Black open-front kaftan", 2400, "قفطان طويل مفتوح من الأمام بأكمام واسعة.", "A long open-front kaftan with wide sleeves."],
  ["brown-leather-sandals", "sandals", "صندل جلد بني", "Brown leather sandals", 950, "صندل بسير عريض ونعل مسطح.", "Sandals with a wide strap and a flat sole."],
  ["grey-egyptian-galabeya", "egyptian", "جلابية رمادية بقَصّة مصري", "Grey Egyptian-cut galabeya", 1350, "جلابية رمادية واسعة بأكمام واسعة.", "A wide grey galabeya with wide sleeves."],
  ["light-blue-gulf-galabeya", "gulf", "جلابية زرقاء فاتحة بقَصّة خليجي", "Light blue Gulf-cut galabeya", 1700, "جلابية زرقاء فاتحة بياقة واقفة وأساور بزر.", "A light blue galabeya with a standing collar and buttoned cuffs."],
  ["olive-kaftan", "kaftans", "قفطان زيتي", "Olive kaftan", 2100, "قفطان زيتي طويل بفتحة على شكل V.", "A long olive kaftan with a V neck."],
  ["sand-linen-set", "linen-sets", "طقم كتان بلون الرمل", "Sand linen set", 1600, "قميص طويل بياقة مستديرة وسروال واسع.", "A long round-neck shirt and loose trousers."],
  ["grey-linen-set", "linen-sets", "طقم كتان رمادي", "Grey linen set", 1550, "قميص طويل وسروال رمادي بنفس اللون.", "A long shirt and trousers in the same grey."],
  ["black-leather-slippers", "sandals", "شبشب جلد أسود", "Black leather slippers", 850, "شبشب مغلق من الأمام ومفتوح من الخلف.", "Slippers closed at the front and open at the back."],
  ["tan-strap-sandals", "sandals", "صندل بسيرين بلون الجمل", "Tan two-strap sandals", 900, "صندل بسيرين متقاطعين ونعل مسطح.", "Sandals with two crossed straps and a flat sole."],
  ["white-embroidered-cap", "shawls-caps", "طاقية بيضاء مطرزة", "White embroidered cap", 180, "طاقية بيضاء بتطريز بنفس اللون.", "A white cap with tone-on-tone embroidery."],
  ["brown-wool-shawl", "shawls-caps", "شال صوف بني", "Brown wool shawl", 750, "شال بني سادة بأطراف بشراشيب.", "A plain brown shawl with fringed ends."],
  ["grey-striped-shawl", "shawls-caps", "شال رمادي مقلّم", "Grey striped shawl", 650, "شال رمادي بخطوط رفيعة.", "A grey shawl with fine stripes."],
];

const catalogue = demoStore({
  name: L("ليوان", "Liwan"),
  description: L("جلابيات وقفاطين وأطقم كتان وشيلان وصنادل رجالية.", "Men's galabeyas, kaftans, linen sets, shawls and sandals."),
  categories: [
    ["egyptian", "جلابيات بقَصّة مصري", "Egyptian-cut galabeyas", scene("tile-1")],
    ["gulf", "جلابيات بقَصّة خليجي", "Gulf-cut galabeyas", scene("tile-2")],
    ["kaftans", "قفاطين", "Kaftans", scene("tile-3")],
    ["shawls-caps", "شيلان وطواقي", "Shawls and caps", scene("tile-4")],
    ["linen-sets", "أطقم كتان", "Linen sets", scene("tile-5")],
    ["sandals", "صنادل وشباشب", "Sandals and slippers", scene("tile-6")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === pieces[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
