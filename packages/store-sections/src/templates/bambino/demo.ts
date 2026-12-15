/**
 * Bambino's demo store and its own content (`bambino` with no niche pack):
 * Nono Baby, the tree look's shop and catalogue, unchanged.
 *
 * Photos: Pexels, checked by eye for the tree look (2026-10-20): blankets,
 * knits, wooden baby toys and nursery baskets. No babies, parents or hands;
 * no new photo. Hero: the elephant blanket (4887085), as before; story: the
 * nursery corner (4964285); about: the basket of soft toys (7055945).
 *
 * Gone with the tree look: the "order in 4 steps" (it promised a call to
 * confirm and delivery to the door) and the parents' quotes (no invented
 * reviews).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * materials and sizes, no safety or health claim. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const PHOTOS = {
  elephantBlanket: pexels(4887085, 900),
  elephantBlanketWide: pexels(4887085, 1600),
  knits: pexels(28259752, 900),
  diapers: pexels(41165, 900),
  stackerGrey: pexels(9271758, 900),
  maracas: pexels(9271755, 900),
  stackBoard: pexels(6692962, 900),
  plushBasket: pexels(7055945, 900),
  plushBasketWide: pexels(7055945, 1200),
  nursery: pexels(4964285, 900),
  nurseryWide: pexels(4964285, 1200),
  sorter: pexels(6693309, 900),
};

/** Bambino's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("ملابس قطنية وألعاب خشبية وبطانيات", "Cotton clothes, wooden toys and blankets"),
    L("الخامة والمقاس في صفحة كل منتج", "Material and size on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("ملابس وألعاب ومستلزمات للمولود والطفل.", "Clothes, toys and essentials for babies and toddlers.") },
  hero: {
    alt: L("بطانية أطفال رمادية برسوم أفيال", "A grey baby blanket with elephants"),
    eyebrow: L("للمولود والطفل", "For babies and toddlers"),
    title: L("ملابس وألعاب للمولود", "Clothes and toys for babies"),
    line: L("ملابس قطنية وألعاب خشبية وبطانيات بمقاسات واضحة.", "Cotton clothes, wooden toys and blankets with clear sizes."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: { title: L("عمّ تبحث؟", "What are you looking for?") },
  products: { primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("المنتجات التي يختارها العملاء أكثر.", "The products customers pick most.") } },
  story: {
    alt: L("ركن غرفة أطفال بسلة ومكعبات", "A nursery corner with a basket and blocks"),
    eyebrow: L("الخامات", "Materials"),
    title: L("قطن وخشب وقماش ناعم", "Cotton, wood and soft fabrics"),
    text: L("نكتب خامة كل قطعة ومقاسها وطريقة العناية بها في صفحتها.", "Every piece's page lists its material, its size and how to care for it."),
    cta: L("اعرف المزيد", "Learn more"),
  },
  features: {
    title: L("في صفحة كل منتج", "On every product page"),
    items: [
      { title: L("الخامة", "Material"), line: L("قطن أو خشب أو قماش، مكتوبة بوضوح.", "Cotton, wood or fabric, clearly listed.") },
      { title: L("المقاس", "Size"), line: L("المقاس وجدول المقاسات للملابس.", "The size, and a size chart for clothes.") },
      { title: L("العناية", "Care"), line: L("طريقة الغسيل والعناية بكل قطعة.", "How to wash and care for each piece.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن مقاس أو منتج.", "Contact us with any question about a size or product.") },
    ],
  },
  trust: [
    { title: L("خامات واضحة", "Clear materials"), line: L("الخامة في صفحة كل منتج", "The material on every product page") },
    { title: L("مقاسات واضحة", "Clear sizes"), line: L("المقاس لكل قطعة", "The size of every piece") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new arrivals first"),
    line: L("نراسلك عند وصول ملابس وألعاب جديدة.", "We write when new clothes and toys arrive."),
  },
  about: {
    line: L("ملابس وألعاب ومستلزمات للمولود والطفل.", "Clothes, toys and essentials for babies and toddlers."),
    alt: L("سلة فيها ألعاب قماش ناعمة", "A basket of soft fabric toys"),
    title: L("منتجات مختارة للأطفال", "Products chosen for little ones"),
    text: L(
      "ملابس قطنية وألعاب خشبية وبطانيات، مع الخامة والمقاس لكل منتج.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "Cotton clothes, wooden toys and blankets, with the material and size of each product.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن مقاس أو منتج.", "Ask us about a size or a product."),
  },
  faq: {
    line: L("المقاسات والخامات والطلبات.", "Sizes, materials and orders."),
    items: [
      { question: L("كيف أختار المقاس المناسب؟", "How do I choose the right size?"), answer: L("المقاس وجدول المقاسات في صفحة كل قطعة. تواصل معنا إن لم تكن متأكدًا.", "Each piece's page gives its size and size chart. Contact us if you are not sure.") },
      { question: L("أين أجد خامة المنتج؟", "Where do I find a product's material?"), answer: L("الخامة وطريقة العناية مكتوبة في صفحة كل منتج.", "Each product's page lists its material and care.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.elephantBlanketWide, tall: PHOTOS.elephantBlanket },
    story: PHOTOS.nurseryWide,
    about: PHOTOS.plushBasketWide,
  },
};

export const DEMO = demoStore({
  name: L("نونو بيبي", "Nono Baby"),
  description: L("ملابس قطنية وألعاب ومستلزمات للمولود.", "Cotton clothes, toys and essentials for babies."),
  categories: [
    ["play", "لعب وتعلّم", "Play & learn", PHOTOS.stackBoard],
    ["clothes", "ملابس وبطاطين", "Clothes & blankets", PHOTOS.knits],
    ["toys", "أول ألعاب", "First toys", PHOTOS.stackerGrey],
    ["gifts", "علب الهدايا", "Gift boxes", PHOTOS.plushBasket],
    ["blankets", "بطاطين", "Blankets", PHOTOS.elephantBlanket],
    ["nappies", "حفاضات", "Nappies", PHOTOS.diapers],
    ["music", "ألعاب موسيقية", "Musical toys", PHOTOS.maracas],
    ["nursery", "غرفة الطفل", "Nursery", PHOTOS.nursery],
  ],
  products: [
    ["elephant-blanket", "blankets", "بطانية الأفيال", "Elephant Blanket", PHOTOS.elephantBlanket, 590, { isFeatured: true, rating: 4.9, sold90: 320 }],
    ["knit-set", "clothes", "طقم تريكو قطن", "Cotton Knit Set", PHOTOS.knits, 690, { sold90: 120 }],
    ["cloth-diapers", "nappies", "حفاضات قماش", "Cloth Nappies, 6", PHOTOS.diapers, 450, { sold90: 80 }],
    ["stacking-rings", "toys", "حلقات التركيب", "Stacking Rings", PHOTOS.stackerGrey, 260, { rating: 4.8, sold90: 198 }],
    ["wooden-maracas", "music", "شخاليل خشب", "Wooden Maracas", PHOTOS.maracas, 220, { sold90: 66 }],
    ["shape-sorter", "play", "لعبة الأشكال", "Shape Sorter", PHOTOS.sorter, 320, { sold90: 54 }],
    ["stack-and-sort-board", "play", "لوحة تركيب وفرز", "Stack & Sort Board", PHOTOS.stackBoard, 560, { compareAtPrice: 650, sold90: 54 }],
    ["stacking-tower", "play", "برج تركيب", "Stacking Tower", PHOTOS.stackerGrey, 290, { sold90: 46 }],
    ["rhythm-shakers-set", "play", "طقم شخاليل إيقاع", "Rhythm Shakers Set", PHOTOS.maracas, 340, { sold90: 38 }],
    ["welcome-baby-box", "gifts", "علبة هدايا المولود", "Welcome Baby Box", PHOTOS.plushBasket, 1250, { compareAtPrice: 1450, isFeatured: true, sold90: 88 }],
    ["nursery-basket-set", "nursery", "طقم سلال غرفة الطفل", "Nursery Basket Set", PHOTOS.nursery, 890, { inStock: false, sold90: 20 }],
  ],
});
