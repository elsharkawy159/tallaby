/**
 * Mashrabiya's demo shop and its own copy: abayas, dresses and kaftans,
 * scarves, sets and prayer clothes. Every line names what is in the photo:
 * colour, cut and trim; no fabric claim, size, service or ruling. Pictures:
 * `library-media/editions/mashrabiya/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "mashrabiya";
const P = (slug: string) => editionPhoto(KEY, slug);

const LIGHT_ALT = L("أقمشة مطوية على صندوق خشبي منقوش بجانب نافذة، وظل النافذة على الحائط", "Folded cloths on a carved wooden chest by a window, its shadow on the wall");

export const OWN = ownCopy(
  {
    "shades.heading": L("لون لكل إطلالة", "A colour for every outfit"),
    "shades.button": L("كل المنتجات", "All products"),
    "light.heading": L("قطع اخترناها لك", "Pieces we picked for you"),
    "light.image_alt": LIGHT_ALT,
    "products.button": L("كل المنتجات", "All products"),
    "outfit.heading": L("نسّق إطلالتك", "Put an outfit together"),
    "outfit.line": L("كل قطعة تُباع وحدها.", "Each piece is sold on its own."),
    "outfit.button": L("كل المنتجات", "All products"),
    "newsletter.image_alt": L("أقمشة بثمانية ألوان معلّقة على قضيب خشبي", "Cloths in eight colours hanging from a wooden rod"),
  },
  {
    "light.image": P("scene-light"),
    "newsletter.image": P("scene-scarves"),
  },
);

export const CONTENT: LookDefaults = {
  announcement: [L("عبايات وفساتين وأوشحة وملابس صلاة", "Abayas, dresses, scarves and prayer clothes")],
  hero: {
    title: L("عبايات بتفاصيل هادئة", "Abayas with quiet details"),
    line: L("ومعها فساتين وأوشحة بألوان يسهل تنسيقها.", "With dresses and scarves in colours that are easy to pair."),
    cta: L("تسوّق المجموعة", "Shop the collection"),
    alt: L("عباية كراميل مفتوحة بحافة مطرّزة، معلّقة على علّاقة خشبية", "An open caramel abaya with embroidered edges, on a wooden hanger"),
  },
  categories: { title: L("من العباية إلى الوشاح", "From abayas to scarves") },
  products: { primary: { title: L("وصل حديثًا", "New in") } },
  newsletter: { title: L("القطع الجديدة على بريدك", "New pieces by email"), line: L("رسالة عند وصول قطع جديدة.", "A message when new pieces arrive.") },
  footer: { line: L("عبايات وفساتين وأوشحة وملابس صلاة.", "Abayas, dresses, scarves and prayer clothes.") },
  about: {
    title: L("ملابس محتشمة", "Modest clothes"),
    line: L("عبايات وفساتين وأوشحة وملابس صلاة.", "Abayas, dresses, scarves and prayer clothes."),
    text: L(
      "نبيع عبايات وفساتين وقفاطين وأطقمًا بقصّات واسعة، ومعها أوشحة ودبابيس بألوان تناسبها.\nلكل قطعة صفحة فيها صورها ووصفها وسعرها.",
      "We sell abayas, dresses, kaftans and sets in loose cuts, with scarves and pins in colours to match.\nEach piece has a page with its photos, description and price.",
    ),
    alt: LIGHT_ALT,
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
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-light"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("مشربية", "Mashrabiya"),
  description: L("عبايات وفساتين وأوشحة وملابس صلاة.", "Abayas, dresses, scarves and prayer clothes."),
  // The third hangs as the shades, the fifth lies in the window's light.
  categories: [
    ["abayas", "عبايات", "Abayas", "plum-crepe-abaya"],
    ["dresses", "فساتين وقفاطين", "Dresses and kaftans", "ivory-embroidered-kaftan"],
    ["scarves", "أوشحة وإكسسوارات", "Scarves and accessories", "patterned-scarf"],
    ["sets", "أطقم وتنانير", "Sets and skirts", "grey-knit-set"],
    ["prayer", "ملابس صلاة", "Prayer clothes", "floral-prayer-dress"],
  ],
  // Newest first: the first eight stand behind the lifted blinds. The featured four make the outfit.
  items: [
    ["caramel-embroidered-abaya", "abayas", "عباية كراميل مطرّزة", "Caramel embroidered abaya", 2350, "تطريز على طول الحافتين وعند نهاية الكمّين.", "Embroidery down both front edges and round the cuffs.", { sold: 46 }],
    ["navy-shirt-dress", "dresses", "فستان كحلي بأزرار", "Navy button-front dress", 1480, "ياقة قميص وأزرار على طول الفستان.", "A shirt collar and buttons all the way down.", { sold: 33 }],
    ["ivory-embroidered-kaftan", "dresses", "قفطان عاجي مطرّز", "Ivory embroidered kaftan", 1980, "تطريز بني حول الياقة وحافة بنية على الكمّين.", "Brown embroidery round the collar and brown-edged sleeves.", { sold: 29 }],
    ["plum-crepe-abaya", "abayas", "عباية برقوقية بأكمام واسعة", "Plum abaya with full sleeves", 1850, "كسرات رفيعة على الكمّين وإسورة عند نهايتهما.", "Fine pleats down the sleeves, gathered into cuffs.", { sold: 24 }],
    ["olive-linen-abaya", "abayas", "عباية زيتية بحزام", "Olive belted abaya", 1790, "أكمام واسعة وحزام يُربط من الأمام.", "Wide sleeves and a belt that ties at the front.", { sold: 38 }],
    ["dusty-rose-maxi-dress", "dresses", "فستان وردي طويل", "Long dusty rose dress", 1420, "ياقة عالية وأكمام تنتهي بإسورة.", "A high collar and cuffed sleeves.", { sold: 41 }],
    ["emerald-kaftan", "dresses", "قفطان أخضر زمردي", "Emerald kaftan", 1890, "لمعة ساتان وأكمام واسعة.", "A satin finish and wide sleeves.", { sold: 27 }],
    ["black-satin-trim-abaya", "abayas", "عباية سوداء بحافة لامعة", "Black abaya with a shiny trim", 1950, "شريط لامع على الحافتين ونهاية الكمّين.", "A shiny band down both edges and round the cuffs.", { sold: 52 }],
    ["sand-linen-set", "sets", "طقم رملي من قطعتين", "Sand two-piece set", 1690, "قميص طويل وبنطلون واسع.", "A long tunic and wide trousers.", { featured: true, sold: 31 }],
    ["grey-knit-set", "sets", "طقم رمادي محبوك", "Grey knitted set", 1560, "كنزة بياقة عالية وتنورة طويلة.", "A high-collar jumper and a long skirt.", { sold: 18 }],
    ["sky-long-tunic", "sets", "قميص طويل سماوي", "Sky blue long shirt", 890, "ياقة وأزرار أمامية وجيب واحد.", "A collar, front buttons and one pocket.", { sold: 22 }],
    ["black-pleated-skirt", "sets", "تنورة سوداء بكسرات", "Black pleated skirt", 780, "كسرات رفيعة وطول كامل.", "Fine pleats, full length.", { sold: 35 }],
    ["teal-chiffon-scarf", "scarves", "وشاح بترولي خفيف", "Light teal scarf", 290, "أطراف متموجة بحياكة رفيعة.", "Wavy edges with a fine hem.", { sold: 44 }],
    ["sand-chiffon-scarf", "scarves", "وشاح رملي خفيف", "Light sand scarf", 290, "لون رملي وأطراف متموجة.", "A sand colour with wavy edges.", { sold: 61 }],
    ["burgundy-satin-scarf", "scarves", "وشاح عنابي لامع", "Burgundy satin-finish scarf", 340, "لمعة ساتان وحافة مخيطة.", "A satin finish and a stitched edge.", { sold: 37 }],
    ["sage-modal-scarf", "scarves", "وشاح أخضر هادئ", "Sage green scarf", 310, "لون واحد بلا نقوش.", "One plain colour, no pattern.", { sold: 48 }],
    ["dusty-pink-crinkle-scarf", "scarves", "وشاح وردي مجعّد", "Dusty pink crinkle scarf", 320, "شراشيب قصيرة على الطرف.", "A short fringe along the edge.", { sold: 40 }],
    ["black-jersey-scarf", "scarves", "وشاح أسود مطفي", "Matte black scarf", 270, "أسود بلا لمعة ولا نقوش.", "Black, with no shine and no pattern.", { sold: 72 }],
    ["ivory-silk-scarf", "scarves", "وشاح عاجي بإطار بني", "Ivory scarf with a brown border", 420, "إطار بني عريض على الأطراف.", "A wide brown border round the edge.", { featured: true, sold: 26 }],
    ["patterned-scarf", "scarves", "وشاح بنقوش هندسية", "Geometric print scarf", 360, "أشكال كبيرة بالبني والعاجي.", "Large shapes in brown and ivory.", { sold: 30 }],
    ["under-scarf-caps", "scarves", "ثلاث بطانات للحجاب", "Three under-scarf caps", 240, "سوداء ورملية وبيضاء.", "Black, sand and white.", { featured: true, sold: 55 }],
    ["magnetic-scarf-pins", "scarves", "ستة دبابيس للأوشحة", "Six scarf pins", 180, "بلون الذهب والفضة واللؤلؤ.", "In gold, silver and pearl colours.", { featured: true, sold: 58 }],
    ["floral-prayer-dress", "prayer", "ثوب صلاة بالورد", "Floral prayer dress", 690, "زهور بنية صغيرة وحافة دانتيل.", "Small brown flowers and a lace edge.", { sold: 43 }],
    ["lilac-prayer-set", "prayer", "طقم صلاة بنفسجي فاتح", "Lilac prayer set", 740, "معه كيس صغير باللون نفسه.", "With a small pouch in the same colour.", { sold: 34 }],
  ],
});
