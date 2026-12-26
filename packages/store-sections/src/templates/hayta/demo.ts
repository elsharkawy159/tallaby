/**
 * Hayta's demo streetwear shop and its own copy: T-shirts, oversized cuts,
 * hoodies and jackets, trousers and shorts, shoes, bags and beanies. Every
 * line names a garment, its cut or its cloth. The copy never uses the theme's
 * own name. Pictures: `library-media/editions/hayta/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "hayta";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "products.button": L("كل المنتجات", "All products"),
    "gig.heading": L("قطع في الصدارة", "The headliners"),
    "gig.button": L("كل القطع", "See them all"),
    "flyers.heading": L("هوديز ثقيلة", "Heavy hoodies"),
    "flyers.button": L("كل الهوديز", "All hoodies"),
    "flyers.image_alt": L("تيشيرتات سوداء ووردية معلّقة أمام حائط خرساني", "Black and pink T-shirts on hangers against a concrete wall"),
    "spray.heading": L("بناطيل وشورتات", "Trousers and shorts"),
    "spray.button": L("كل البناطيل", "All bottoms"),
    "fold.heading": L("أحذية وحقائب وقبعات", "Shoes, bags and beanies"),
    "fold.button": L("كل الإكسسوارات", "All accessories"),
    "fold.image_alt": L("ياقة تيشيرت أسود بشريط وردي من الداخل", "The collar of a black T-shirt with pink tape inside"),
    "newsletter.image_alt": L("تيشيرت أسود واسع على أرضية خرسانية", "A loose black T-shirt on a concrete floor"),
  },
  {
    "hero.wall": P("scene-wall"),
    "products.wall": P("scene-wall"),
    "flyers.image": P("scene-hangers"),
    "fold.image": P("scene-collar"),
    "newsletter.image": P("scene-washed"),
  },
);

export const CONTENT: LookDefaults = {
  announcement: [L("تيشيرتات وهوديز وبناطيل بقصّات واسعة", "T-shirts, hoodies and trousers in loose cuts")],
  hero: {
    title: L("قطن ثقيل وقصّة واسعة", "Heavy cotton, loose cut"),
    line: L("تيشيرتات وهوديز وبناطيل بألوان سادة وقوية.", "T-shirts, hoodies and trousers in strong plain colours."),
    cta: L("تسوّق الآن", "Shop now"),
    alt: L("هودي وردي بسحّاب وغطاء رأس", "A pink zip hoodie"),
  },
  categories: { title: L("تيشيرت وهودي وبنطلون", "Tees, hoodies, bottoms") },
  products: { primary: { title: L("ألوان على الحائط", "Colour on the wall") } },
  newsletter: { title: L("جديد على الحائط", "New on the wall"), line: L("رسالة عند وصول تيشيرتات وهوديز جديدة.", "A message when new T-shirts and hoodies arrive.") },
  footer: { line: L("تيشيرتات وهوديز وبناطيل وأحذية وحقائب.", "T-shirts, hoodies, trousers, shoes and bags.") },
  about: {
    title: L("ملابس بقصّات واسعة", "Clothes with room in them"),
    line: L("قطن ثقيل وألوان سادة.", "Heavy cotton and plain colours."),
    text: L(
      "نبيع تيشيرتات وهوديز وبناطيل وشورتات بقصّات واسعة، ومعها أحذية وحقائب وقبعات.\nتجد الخامة والمقاسات في صفحة كل قطعة.",
      "We sell T-shirts, hoodies, trousers and shorts in loose cuts, with shoes, bags and beanies to match.\nEach piece lists its fabric and sizes on its own page.",
    ),
    alt: L("تيشيرتات سوداء بينها تيشيرت وردي", "A rail of black T-shirts with one pink one"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن مقاس أو لون أو عن طلبك.", "Ask us about a size, a colour or your order.") },
  faq: {
    line: L("المقاسات والطلب والتوصيل.", "Sizes, ordering and delivery."),
    items: [
      {
        question: L("كيف أختار المقاس؟", "How do I choose my size?"),
        answer: L("افتح صفحة القطعة لتقرأ مقاساتها، وقارنها بقطعة عندك.", "Open the piece's page to read its sizes and compare them with something you own."),
      },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-rail"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("حيطة", "Hayta"),
  description: L("تيشيرتات وهوديز وبناطيل وأحذية وحقائب.", "T-shirts, hoodies, trousers, shoes and bags."),
  categories: [
    ["tees", "تيشيرتات", "T-shirts", "blue-tie-dye-tee"],
    ["oversized", "قصّات واسعة", "Oversized", "washed-black-oversized-tee"],
    ["hoodies", "هوديز وجاكيتات", "Hoodies", "cobalt-zip-hoodie"],
    ["bottoms", "بناطيل وشورتات", "Bottoms", "black-track-pants"],
    ["shoes", "أحذية", "Shoes", "black-canvas-high-top"],
    ["bags", "حقائب وقبعات", "Bags and beanies", "pink-beanie"],
  ],
  items: [
    ["cobalt-oversized-tee", "oversized", "تيشيرت واسع أزرق", "Blue oversized tee", 520, "قطن ثقيل بكتف منخفض وكم عريض.", "Heavy cotton with a dropped shoulder and wide sleeves."],
    ["green-block-tee", "tees", "تيشيرت أخضر وأبيض", "Green block tee", 440, "قطن بلونين يلتقيان على الصدر.", "Cotton in two colours that meet at the chest."],
    ["pink-oversized-tee", "oversized", "تيشيرت واسع وردي", "Pink oversized tee", 520, "قطن ثقيل بكتف منخفض وكم عريض.", "Heavy cotton with a dropped shoulder and wide sleeves.", { sold: 88 }],
    ["blue-tie-dye-tee", "tees", "تيشيرت بدوائر زرقاء", "Blue tie-dye tee", 490, "قطن مصبوغ بدوائر زرقاء وبيضاء.", "Cotton dyed in blue and white circles.", { sold: 90 }],
    ["black-tee", "tees", "تيشيرت أسود", "Black tee", 380, "قطن سادة برقبة مستديرة.", "Plain cotton with a crew neck.", { sold: 82 }],
    ["washed-black-oversized-tee", "oversized", "تيشيرت أسود مغسول", "Washed black tee", 560, "قطن ثقيل مغسول بلون باهت.", "Heavy cotton washed to a faded black."],
    ["olive-oversized-tee", "oversized", "تيشيرت واسع زيتي", "Olive oversized tee", 520, "قطن ثقيل بكتف منخفض وكم عريض.", "Heavy cotton with a dropped shoulder and wide sleeves."],
    ["navy-stripe-tee", "tees", "تيشيرت مخطط كحلي", "Navy striped tee", 460, "قطن بخطوط كحلية وبيضاء عريضة.", "Cotton in wide navy and white stripes."],
    ["sand-oversized-tee", "oversized", "تيشيرت واسع رملي", "Sand oversized tee", 520, "قطن ثقيل بكتف منخفض وكم عريض.", "Heavy cotton with a dropped shoulder and wide sleeves."],
    ["pink-zip-hoodie", "hoodies", "هودي وردي بسحّاب", "Pink zip hoodie", 1250, "قطن مبطّن بوبر، وجيبان وغطاء رأس برباط.", "Brushed cotton with two pockets and a drawstring hood.", { sold: 96 }],
    ["washed-black-pullover", "hoodies", "هودي أسود مغسول", "Washed black pullover", 1190, "قطن ثقيل بلا سحّاب، وجيب أمامي واسع.", "Heavy cotton with no zip and one wide front pocket."],
    ["cobalt-zip-hoodie", "hoodies", "هودي أزرق بسحّاب", "Blue zip hoodie", 1250, "قطن مبطّن بوبر، وجيبان وغطاء رأس برباط.", "Brushed cotton with two pockets and a drawstring hood."],
    ["grey-zip-hoodie", "hoodies", "هودي رمادي بسحّاب", "Grey zip hoodie", 1180, "قطن مبطّن بوبر، وجيبان وغطاء رأس برباط.", "Brushed cotton with two pockets and a drawstring hood."],
    ["green-zip-hoodie", "hoodies", "هودي أخضر بسحّاب", "Green zip hoodie", 1250, "قطن مبطّن بوبر، وجيبان وغطاء رأس برباط.", "Brushed cotton with two pockets and a drawstring hood."],
    ["black-zip-hoodie", "hoodies", "هودي أسود بسحّاب", "Black zip hoodie", 1250, "قطن مبطّن بوبر، وجيبان وغطاء رأس برباط.", "Brushed cotton with two pockets and a drawstring hood.", { sold: 86 }],
    ["white-windbreaker", "hoodies", "جاكيت أبيض خفيف", "White windbreaker", 1390, "قماش خفيف بغطاء رأس وأساور مطاطية.", "A light shell with a hood and elastic cuffs."],
    ["black-track-jacket", "hoodies", "جاكيت أسود بسحّاب", "Black track jacket", 1090, "ياقة عالية وجيبان بسحّاب.", "A high collar and two zip pockets."],
    ["pink-sweat-shorts", "bottoms", "شورت وردي", "Pink sweat shorts", 480, "قطن بخصر مطاطي ورباط.", "Cotton with an elastic waist and a drawstring."],
    ["black-cargo-trousers", "bottoms", "بنطلون بجيوب جانبية", "Black cargo trousers", 920, "بنطلون أسود بجيوب كبيرة وقصّة مستقيمة.", "Large side pockets and a straight leg.", { sold: 93 }],
    ["green-sweat-shorts", "bottoms", "شورت أخضر", "Green sweat shorts", 480, "قطن بخصر مطاطي ورباط.", "Cotton with an elastic waist and a drawstring."],
    ["black-track-pants", "bottoms", "بنطلون بخط أبيض", "Side-stripe trousers", 740, "بنطلون أسود بخطوط بيضاء على الجانب.", "Black trousers with white stripes down the side.", { sold: 84 }],
    ["cobalt-joggers", "bottoms", "بنطلون رياضي أزرق", "Blue joggers", 690, "خصر مطاطي وجيبان بسحّاب.", "An elastic waist and two zip pockets."],
    ["grey-joggers", "bottoms", "بنطلون رياضي رمادي", "Grey joggers", 690, "خصر مطاطي وجيبان بسحّاب.", "An elastic waist and two zip pockets."],
    ["grey-sweat-shorts", "bottoms", "شورت رمادي", "Grey sweat shorts", 460, "قطن بخصر مطاطي ورباط.", "Cotton with an elastic waist and a drawstring."],
    ["black-checker-slip-on", "shoes", "حذاء مربعات", "Checkered slip-ons", 890, "قماش بمربعات بيضاء وسوداء من دون رباط.", "Black and white checked canvas with no laces.", { featured: true }],
    ["black-laptop-backpack", "bags", "حقيبة ظهر سوداء", "Black backpack", 1150, "جيب للحاسوب المحمول وجيب أمامي.", "A laptop sleeve and a front pocket.", { featured: true }],
    ["black-canvas-high-top", "shoes", "حذاء قماش أسود", "Black high-tops", 980, "قماش أسود برقبة عالية ونعل أبيض.", "Black canvas with a high ankle and a white sole.", { featured: true, sold: 85 }],
    ["pink-beanie", "bags", "قبعة صوف وردية", "Pink beanie", 290, "تريكو مضلّع بحافة مطوية.", "Rib knit with a turned-up edge.", { featured: true }],
    ["grey-everyday-backpack", "bags", "حقيبة ظهر رمادية", "Grey backpack", 950, "حقيبة خفيفة بجيب أمامي.", "A light bag with a front pocket.", { featured: true }],
    ["white-chunky-sneaker", "shoes", "حذاء أبيض عريض", "White chunky sneakers", 1690, "نعل سميك ولسان مبطّن.", "A thick sole and a padded tongue.", { featured: true, sold: 80 }],
    ["black-gym-duffel", "bags", "حقيبة سفر سوداء", "Black duffel bag", 1080, "حقيبة واسعة بحزام كتف وجيب جانبي.", "A roomy bag with a shoulder strap and a side pocket.", { featured: true }],
    ["black-beanie", "bags", "قبعة صوف سوداء", "Black beanie", 290, "تريكو مضلّع بحافة مطوية.", "Rib knit with a turned-up edge."],
    ["white-tee", "tees", "تيشيرت أبيض", "White tee", 380, "قطن سادة برقبة مستديرة.", "Plain cotton with a crew neck."],
    ["grey-tee", "tees", "تيشيرت رمادي", "Grey tee", 380, "قطن سادة برقبة مستديرة.", "Plain cotton with a crew neck."],
    ["white-pink-runner", "shoes", "حذاء رياضي أبيض ووردي", "White and pink runners", 1580, "شبك خفيف ونعل مرن.", "Light mesh and a flexible sole.", { featured: true }],
  ],
});
