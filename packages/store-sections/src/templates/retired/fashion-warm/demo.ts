/**
 * Nawl's demo store and its own content (`fashion-warm`, no niche pack).
 *
 * The catalog is the tree look's, unchanged: six categories, forty pieces.
 * Photos: Pexels, each checked by eye at full size (2026-10-28): garments on
 * hangers, hooks and rails, folded knits, shoes, belts and bags only; no
 * people or hands, no readable labels or brand lettering, none shared with
 * the other fashion templates. Hero 8311879; the three-photo essay 6347892,
 * 35033800, 10558182; banner, story and about 10557058; tiles 2814866,
 * 996329, 14686151, 8112996, 31129829, 11962316 (the tree look's notes list
 * every swap made after the check).
 *
 * `CONTENT` reaches the sections only through `BIND` (home.ts). Copy follows
 * the template-copywriter skill: about the products, no services promised.
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { LookDefaults } from "../../editions/types";
import { demoStore, pexels } from "../../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  hero: pexels(8311879, 1920),
  storeRail: pexels(6347892, 1200),
  storeStand: pexels(35033800, 1200),
  storeShirts: pexels(10558182, 1200),
  aboutPage: pexels(10557058, 1200),
  catDresses: pexels(2814866, 1200),
  catShirts: pexels(996329, 1200),
  catKnitwear: pexels(14686151, 1200),
  catOuterwear: pexels(8112996, 1200),
  catShoes: pexels(31129829, 1200),
  catAccessories: pexels(11962316, 1200),
};

/** Nawl's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("قطن وكتان وصوف طبيعي", "Natural cotton, linen and wool"),
    L("تفاصيل ومقاسات واضحة لكل قطعة", "Clear details and sizes for every piece"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  footer: { line: L("ملابس من القطن والكتان والصوف الطبيعي.", "Clothes in natural cotton, linen and wool.") },
  hero: {
    alt: L("شماعات خشبية عليها قمصان وجينز", "Wooden hangers with shirts and denim"),
    eyebrow: L("مجموعة القطن والكتان", "The cotton and linen edit"),
    title: L("ملابس بسيطة لكل يوم", "Simple clothes for every day"),
    line: L("قطن وكتان مغسول بألوان ترابية هادئة.", "Cotton and washed linen in calm earth tones."),
    cta: L("تسوّق المجموعة", "Shop the edit"),
  },
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: {
    primary: { title: L("القطع الأكثر طلبًا", "The most ordered pieces"), line: L("خامات طبيعية وقصّات مريحة.", "Natural fabrics and easy cuts.") },
  },
  features: {
    eyebrow: L("كيف نختار القطع", "How we choose"),
    title: L("من اختيارنا إلى طلبك", "From our pick to your order"),
    items: [
      { title: L("نختار", "We choose"), line: L("خامات طبيعية مثل القطن والكتان.", "Natural fabrics such as cotton and linen."), alt: L("قمصان وجواكت على حامل في متجر", "Shirts and jackets on a shop rail") },
      { title: L("نراجع", "We check"), line: L("المقاسات والخامة لكل قطعة.", "The sizes and fabric of every piece."), alt: L("حامل ملابس بجانب طاولة عرض", "A clothing stand beside a display table") },
      { title: L("نساعدك", "We help"), line: L("في أي سؤال عن المقاس أو القطعة.", "With any question about a size or a piece."), alt: L("قمصان معلّقة بألوان هادئة", "Shirts hanging in calm colours") },
    ],
  },
  banner: {
    alt: L("ركن فيه شماعة خضراء ونباتات", "A corner with a green rail and plants"),
    eyebrow: L("الموسم الجديد", "New season"),
    title: L("قطن وكتان لكل يوم", "Cotton and linen for every day"),
    line: L("قمصان وفساتين وتريكو بألوان هادئة.", "Shirts, dresses and knits in calm colours."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  newsletter: {
    title: L("رسالة قصيرة عن الجديد", "A short letter about new pieces"),
    line: L("نكتب رسالة قصيرة عن القطع الجديدة وطرق تنسيقها.", "A short letter about new pieces and how to style them."),
  },
  story: {
    alt: L("ركن فيه شماعة خضراء ونباتات", "A corner with a green rail and plants"),
    eyebrow: L("منتجاتنا", "Our pieces"),
    title: L("ملابس لكل يوم", "Clothes made for every day"),
    text: L("نختار قطعًا من القطن والكتان والصوف، ونعرض الخامة والمقاسات لكل قطعة بوضوح.", "We pick cotton, linen and wool pieces, with the fabric and sizes of each shown clearly."),
    cta: L("تسوّق الأكثر مبيعًا", "Shop best sellers"),
  },
  about: {
    line: L("ملابس من القطن والكتان الطبيعي.", "Clothes in natural cotton and linen."),
    alt: L("ركن فيه شماعة خضراء ونباتات", "A corner with a green rail and plants"),
    title: L("ملابس لكل يوم", "Clothes made for every day"),
    text: L(
      "نختار قطعًا من القطن والكتان والصوف، ونعرض الخامة والمقاسات لكل قطعة بوضوح.\nتواصل معنا لأي سؤال عن منتجاتنا.",
      "We pick cotton, linen and wool pieces, with the fabric and sizes of each shown clearly.\nContact us with any question about our products.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("تواصل معنا لأي سؤال عن منتج أو طلب.", "Contact us with any question about a product or an order."),
  },
  faq: {
    line: L("القماش والمقاسات والعناية.", "Fabric, sizing and care."),
    items: [
      {
        question: L("كيف أغسل الكتان؟", "How do I wash linen?"),
        answer: L("اغسله على ٣٠ درجة مقلوبًا وانشره في الظل. يصبح الكتان أنعم مع كل غسلة.", "Wash it inside out at 30°C and dry it in the shade. Linen softens with every wash."),
      },
      { question: L("أين أجد مقاسات القطعة؟", "Where do I find a piece's sizes?"), answer: L("المقاسات والخامة مذكورة في صفحة كل منتج.", "Each product page lists its sizes and fabric.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.hero },
    banner: PHOTOS.aboutPage,
    story: PHOTOS.aboutPage,
    features: [PHOTOS.storeRail, PHOTOS.storeStand, PHOTOS.storeShirts],
  },
};

export const DEMO = demoStore({
  name: L("نَوْل", "Nawl"),
  description: L("ملابس من القطن والكتان الطبيعي.", "Clothes in natural cotton and linen."),
  categories: [
    ["dresses", "الفساتين", "Dresses", PHOTOS.catDresses],
    ["shirts", "القمصان والتيشيرتات", "Shirts & tees", PHOTOS.catShirts],
    ["knitwear", "التريكو", "Knitwear", PHOTOS.catKnitwear],
    ["outerwear", "الجواكت والمعاطف", "Outerwear", PHOTOS.catOuterwear],
    ["shoes", "الأحذية", "Shoes", PHOTOS.catShoes],
    ["accessories", "الإكسسوارات", "Accessories", PHOTOS.catAccessories],
  ],
  products: [
    // Dresses
    ["meadow-cotton-dress", "dresses", "فستان قطن واسع", "Meadow Cotton Dress", P(15114700), 1650, { isFeatured: true, rating: 4.8, sold90: 47 }],
    ["ivory-satin-gown", "dresses", "فستان ساتان عاجي", "Ivory Satin Gown", P(38273589), 6900, { rating: 4.9, sold90: 18 }],
    ["doorway-tulle-dress", "dresses", "فستان تول أبيض", "White Tulle Dress", P(28651555), 5400, { rating: 4.7, sold90: 21 }],
    ["v-neck-lace-dress", "dresses", "فستان دانتيل رقبة V", "V-Neck Lace Dress", P(19882184), 5900, { compareAtPrice: 6600, rating: 4.8, sold90: 16 }],
    ["floral-galabeya-dress", "dresses", "فستان مورد طويل", "Long Floral Dress", P(15535548), 3900, { rating: 4.6, sold90: 12 }],
    ["beaded-bodice-gown", "dresses", "فستان مطرز", "Beaded Bodice Gown", P(35865069), 7400, { rating: 4.7, sold90: 9 }],
    ["red-wrap-dresses", "dresses", "فستان لف أحمر", "Red Wrap Dress", P(10328731), 1850, { rating: 4.6, sold90: 26 }],
    ["bridal-lace-rail", "dresses", "فستان دانتيل عاجي", "Ivory Lace Dress", P(8459374), 1290, { rating: 4.5, sold90: 31, inStock: false }],
    // Shirts & tees
    ["sand-pocket-tee", "shirts", "تيشيرت جيب رملي", "Sand Pocket Tee", P(37704849), 590, { isFeatured: true, rating: 4.8, sold90: 72 }],
    ["linen-overshirts", "shirts", "قميص كتان بمقاس واسع", "Linen Overshirt", P(7671163), 1350, { rating: 4.7, sold90: 38 }],
    ["closet-dress-shirts", "shirts", "قميص قطن رسمي", "Cotton Dress Shirt", P(965632), 990, { rating: 4.6, sold90: 29 }],
    ["soft-crew-tees", "shirts", "تيشيرت قطن ناعم", "Soft Crew Tee", P(3735641), 520, { rating: 4.7, sold90: 44 }],
    ["warm-tone-tees", "shirts", "تيشيرت بألوان دافئة", "Warm Tone Tee", P(26601192), 590, { compareAtPrice: 690, rating: 4.5, sold90: 22 }],
    ["charcoal-crew-tee", "shirts", "تيشيرت فحمي", "Charcoal Crew Tee", P(8532638), 540, { rating: 4.6, sold90: 34 }],
    ["white-linen-shirts", "shirts", "قميص كتان أبيض", "White Linen Shirt", P(17281873), 1250, { rating: 4.9, sold90: 51 }],
    ["red-stripe-shirt", "shirts", "قميص مقلم أحمر", "Red Stripe Shirt", P(12955555), 1090, { rating: 4.7, sold90: 19 }],
    // Knitwear
    ["striped-mohair-knit", "knitwear", "بلوفر موهير مقلم", "Striped Mohair Knit", P(5603009), 1750, { rating: 4.8, sold90: 33 }],
    ["mustard-rib-sweater", "knitwear", "بلوفر مضلع بلون الخردل", "Mustard Rib Sweater", P(30263571), 1450, { isFeatured: true, rating: 4.9, sold90: 58 }],
    ["autumn-cable-cardigan", "knitwear", "كارديجان مضفّر رمادي", "Grey Cable Cardigan", P(19112315), 1890, { rating: 4.7, sold90: 27 }],
    ["caramel-twist-knit", "knitwear", "بلوفر كراميل", "Caramel Knit", P(14641423), 1390, { rating: 4.6, sold90: 24 }],
    ["oat-wool-sweater", "knitwear", "بلوفر صوف شوفاني", "Oat Wool Sweater", P(5789582), 1590, { rating: 4.7, sold90: 20 }],
    ["camel-knit-stack", "knitwear", "بلوفر مضلع جملي", "Camel Rib Sweater", P(30263575), 1690, { compareAtPrice: 1950, rating: 4.5, sold90: 15 }],
    ["stool-knit-bundle", "knitwear", "بلوفر صوف بني سميك", "Chunky Brown Sweater", P(5602996), 1790, { rating: 4.8, sold90: 13 }],
    ["berry-stripe-sweater", "knitwear", "بلوفر توتي مقلم", "Berry Stripe Sweater", P(12944791), 1290, { rating: 4.6, sold90: 22 }],
    // Outerwear
    ["camel-coats-copper-rail", "outerwear", "معطف جملي", "Camel Coat", P(10772702), 3900, { rating: 4.9, sold90: 41 }],
    ["waxed-field-jackets", "outerwear", "جاكيت شمع زيتي", "Waxed Field Jacket", P(5490207), 3200, { rating: 4.7, sold90: 25 }],
    ["trench-on-hooks", "outerwear", "معطف ترنش بيج", "Beige Trench Coat", P(7790205), 3600, { isFeatured: true, rating: 4.8, sold90: 36 }],
    ["shearling-collar-jacket", "outerwear", "جاكيت بياقة فرو", "Shearling Collar Jacket", P(8113000), 4200, { rating: 4.6, sold90: 17 }],
    ["pastel-hoodie-jackets", "outerwear", "جاكيت بقلنسوة بألوان هادئة", "Pastel Hooded Jacket", P(9594671), 1450, { rating: 4.5, sold90: 23 }],
    ["vintage-colour-jackets", "outerwear", "جاكيت ملون بطابع كلاسيكي", "Vintage Colour Jacket", P(9393922), 1650, { rating: 4.4, sold90: 11 }],
    ["sunlit-work-jacket", "outerwear", "جاكيت عمل كحلي", "Navy Work Jacket", P(15124231), 2100, { rating: 4.7, sold90: 19 }],
    ["studio-cream-blazer", "outerwear", "بليزر كريمي", "Cream Blazer", P(9218536), 2900, { compareAtPrice: 3300, rating: 4.8, sold90: 14 }],
    // Shoes
    ["cognac-heeled-boots", "shoes", "بوت كعب كونياك", "Cognac Heeled Boots", P(27658532), 2650, { rating: 4.8, sold90: 29 }],
    ["woven-mesh-slides", "shoes", "شبشب شبك منسوج", "Woven Mesh Slides", P(31451024), 890, { rating: 4.6, sold90: 33 }],
    ["handmade-leather-slippers", "shoes", "بابوج جلد يدوي", "Handmade Leather Slippers", P(12164656), 1100, { rating: 4.7, sold90: 21 }],
    ["tan-slingback-heels", "shoes", "صندل مفتوح الكعب عسلي", "Tan Slingback Heels", P(36581188), 1490, { rating: 4.5, sold90: 16 }],
    // Accessories
    ["leather-belt-set", "accessories", "حزام جلد طبيعي", "Natural Leather Belt", P(31959214), 590, { rating: 4.7, sold90: 30 }],
    ["quilted-zip-wallets", "accessories", "محفظة سوستة مبطنة", "Quilted Zip Wallet", P(22434780), 690, { rating: 4.6, sold90: 24 }],
    ["teal-satchel", "accessories", "حقيبة يد فيروزية", "Teal Satchel", P(4830923), 2900, { rating: 4.8, sold90: 18 }],
    ["buckle-belt-wall", "accessories", "حزام بإبزيم ملون", "Coloured Buckle Belt", P(35222039), 520, { rating: 4.5, sold90: 12 }],
  ],
});
