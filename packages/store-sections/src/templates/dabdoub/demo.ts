/**
 * Dabdoub's demo shop and its own copy: kids' tops, trousers, dresses and
 * sets, jackets, shoes and accessories. Every line names what is in the photo:
 * no size, age, fabric claim or service. Pictures: `library-media/editions/dabdoub/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "dabdoub";
const P = (slug: string) => editionPhoto(KEY, slug);

const ROOM_ALT = L("ملابس أطفال معلّقة على حامل خشبي أمام حائط فيروزي، ودب محشو على كرسي صغير", "Kids' clothes on a wooden rail by a turquoise wall, and a teddy bear on a small stool");

export const OWN = ownCopy(
  {
    "outfit.heading": L("طقم على ذوقك", "Mix and match"),
    "outfit.line": L("حرّك الصفين حتى تجد الطقم الذي يعجبك.", "Slide the two rows until you find an outfit you like."),
    "outfit.button": L("كل الملابس", "All clothes"),
    "collections.button": L("كل المنتجات", "All products"),
    "products.button": L("كل المنتجات", "All products"),
    "outerwear.heading": L("جاهزون للخروج", "Ready to go out"),
    "outerwear.image_alt": L("دب محشو بمعطف مطر أصفر وحذاء مطر أخضر", "A teddy bear in a yellow raincoat and green rain boots"),
    "stickers.heading": L("تكملة الطقم", "Finish the outfit"),
    "newsletter.image_alt": ROOM_ALT,
  },
  {
    "hero.scissors": P("cut-scissors"),
    "outfit.doll": P("cut-hero"),
    "products.scissors": P("cut-scissors"),
    "outerwear.image": P("cut-rain-bear"),
    "newsletter.image": P("scene-room"),
  },
);

export const CONTENT: LookDefaults = {
  announcement: [L("ملابس وأحذية وإكسسوارات للأطفال", "Clothes, shoes and accessories for kids")],
  hero: {
    title: L("ملابس مرحة للأطفال", "Fun clothes for kids"),
    line: L("تيشيرتات وبناطيل وفساتين وجاكيتات وأحذية.", "T-shirts, trousers, dresses, jackets and shoes."),
    cta: L("تسوّق الملابس", "Shop the clothes"),
    alt: L("دب محشو بني بسالوبيت جينز وتيشيرت مخطط", "A brown teddy bear in denim dungarees and a striped top"),
  },
  categories: { title: L("ماذا نلبس اليوم؟", "What shall we wear today?") },
  products: { primary: { title: L("وصل حديثًا", "Just arrived") } },
  newsletter: { title: L("الجديد على بريدك", "New clothes by email"), line: L("رسالة عند وصول ملابس جديدة.", "A message when new clothes arrive.") },
  footer: { line: L("ملابس وأحذية وإكسسوارات للأطفال.", "Clothes, shoes and accessories for kids.") },
  about: {
    title: L("ملابس للصغار", "Clothes for little ones"),
    line: L("للعب والمدرسة والخروج.", "For play, school and going out."),
    text: L(
      "نبيع تيشيرتات وقمصانًا وبناطيل وفساتين وجاكيتات للأطفال، ومعها أحذية وجوارب وقبعات.\nلكل قطعة صفحة فيها صورها ووصفها وسعرها.",
      "We sell kids' T-shirts, shirts, trousers, dresses and jackets, with shoes, socks and hats to go with them.\nEach piece has a page with its photos, description and price.",
    ),
    alt: ROOM_ALT,
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن قطعة أو مقاس أو طلب.", "Ask us about a piece, a size or an order.") },
  faq: {
    line: L("المقاسات والغسيل والطلب.", "Sizes, washing and ordering."),
    items: [
      { question: L("كيف أختار المقاس؟", "How do I choose a size?"), answer: L("راجع المقاسات في صفحة المنتج، أو اسألنا قبل الطلب.", "Check the sizes on the product's page, or ask us before you order.") },
      { question: L("كيف أغسل القطعة؟", "How do I wash a piece?"), answer: L("اتبع تعليمات الغسيل المكتوبة على القطعة، أو اسألنا عنها.", "Follow the washing label on the piece, or ask us about it.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-room"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("دبدوب", "Dabdoub"),
  description: L("ملابس وأحذية وإكسسوارات للأطفال.", "Clothes, shoes and accessories for kids."),
  // The first two dress the doll of the mix-and-match rows: tops, then trousers.
  categories: [
    ["tops", "تيشيرتات وقمصان", "Tops and shirts", "striped-long-sleeve-top"],
    ["trousers", "بناطيل وشورتات", "Trousers and shorts", "blue-kids-jeans"],
    ["dresses", "فساتين وأطقم", "Dresses and sets", "yellow-floral-dress"],
    ["jackets", "جاكيتات", "Jackets", "red-zip-hoodie"],
    ["shoes", "أحذية وإكسسوارات", "Shoes and accessories", "green-rain-boots"],
  ],
  // Newest first: the first ones lie on the punched sheet. The dearest four lie round the hero's bear.
  items: [
    ["star-pyjamas", "dresses", "بيجامة بالنجوم", "Star pyjamas", 540, "قميص وبنطلون كحليان بنجوم بيضاء.", "A navy top and trousers with white stars.", { sold: 34 }],
    ["gingham-dress", "dresses", "فستان مربعات", "Checked dress", 760, "مربعات بيضاء وفيروزية وأكمام قصيرة منفوشة.", "White and teal checks with short puff sleeves.", { featured: true, sold: 28 }],
    ["denim-dungarees", "dresses", "سالوبيت جينز", "Denim dungarees", 690, "حمالات بزرّين وجيب أمامي.", "Straps with two buttons and a front pocket.", { featured: true, sold: 41 }],
    ["yellow-floral-dress", "dresses", "فستان أصفر بالورد", "Yellow daisy dress", 720, "زهور بيضاء صغيرة وكشكشة على الكتفين.", "Small white daisies and ruffled shoulders.", { sold: 25 }],
    ["lilac-sweatshirt", "tops", "سويت شيرت بنفسجي", "Lilac sweatshirt", 480, "ياقة مستديرة وأطراف مضلّعة.", "A round neck with ribbed cuffs and hem.", { sold: 22 }],
    ["orange-corduroy-trousers", "trousers", "بنطلون مضلّع برتقالي", "Orange corduroy trousers", 460, "قماش بخطوط بارزة وجيبان مائلان.", "Ribbed corduroy with two slanted pockets.", { sold: 19 }],
    ["red-canvas-trainers", "shoes", "حذاء رياضي أحمر", "Red trainers", 620, "رباط أبيض ومقدمة بيضاء.", "White laces and white toe caps.", { sold: 38 }],
    ["striped-long-sleeve-top", "tops", "تيشيرت مخطط بكم طويل", "Striped long-sleeve top", 380, "خطوط كحلية وبيضاء وياقة مستديرة.", "Navy and white stripes with a round neck.", { sold: 47 }],
    ["yellow-raincoat", "jackets", "معطف مطر أصفر", "Yellow raincoat", 850, "غطاء رأس وجيبان وأزرار كبس.", "A hood, two pockets and snap buttons.", { featured: true, sold: 30 }],
    ["red-zip-hoodie", "jackets", "هودي أحمر بسحّاب", "Red zip hoodie", 780, "غطاء رأس وجيب أمامي.", "A hood and a front pocket.", { sold: 36 }],
    ["kids-denim-jacket", "jackets", "جاكيت جينز", "Denim jacket", 740, "أزرق فاتح بأزرار وجيبين على الصدر.", "Light blue with buttons and two chest pockets.", { sold: 21 }],
    ["mint-knit-cardigan", "jackets", "كارديجان أخضر فاتح", "Mint cardigan", 590, "محبوك بأربعة أزرار بنية.", "Knitted, with four brown buttons.", { sold: 14 }],
    ["blue-kids-jeans", "trousers", "بنطلون جينز أزرق", "Blue jeans", 450, "زر معدني وجيوب أمامية.", "A metal button and front pockets.", { sold: 44 }],
    ["green-kids-shorts", "trousers", "شورت أخضر", "Green shorts", 290, "خصر مطاطي ورباط فاتح.", "An elastic waist with a pale drawstring.", { sold: 26 }],
    ["grey-kids-joggers", "trousers", "بنطلون رياضي رمادي", "Grey joggers", 390, "خصر مطاطي وأطراف مضلّعة عند الكاحل.", "An elastic waist and ribbed ankles.", { sold: 33 }],
    ["yellow-pocket-tshirt", "tops", "تيشيرت أصفر بجيب", "Yellow pocket T-shirt", 260, "كم قصير وجيب على الصدر.", "Short sleeves and a chest pocket.", { sold: 40 }],
    ["checked-shirt", "tops", "قميص مربعات أحمر", "Red checked shirt", 420, "ياقة وأزرار أمامية ومربعات حمراء وبيضاء.", "A collar, front buttons and red and white checks.", { sold: 17 }],
    ["green-rain-boots", "shoes", "حذاء مطر أخضر", "Green rain boots", 520, "رقبة عالية وحلقتان للشد.", "Tall boots with pull loops.", { sold: 29 }],
    ["pompom-beanie", "shoes", "قبعة محبوكة برتقالية", "Orange knit hat", 220, "كرة بيضاء في أعلاها.", "A white pompom on top.", { sold: 24 }],
    ["striped-kids-socks", "shoes", "جوارب مخططة", "Striped socks", 140, "ثلاثة أزواج بخطوط ملوّنة.", "Three pairs with coloured stripes.", { sold: 52 }],
  ],
});
