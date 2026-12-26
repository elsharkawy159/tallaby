/**
 * Khizana's demo women's fashion store and its own copy: dresses, tops,
 * abayas, sets, bags and shoes. Lines name the garment, its fabric and its
 * cut; nothing about bodies, no offer, no promise. Pictures:
 * `library-media/editions/khizana/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "khizana";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "outfit.heading": L("إطلالة كاملة", "The whole outfit"),
    "outfit.image_alt": L("سترة بنية وقميص كريمي على شمّاعتين وبنطلون مطوي على مقعد خشبي", "A brown blazer and a cream shirt on hangers, trousers folded on a wooden bench"),
    "wall.heading": L("حقائب وأحذية", "Bags and shoes"),
    "fabric.heading": L("مخمل وتطريز", "Velvet and embroidery"),
    "fabric.button": L("كل العبايات", "All abayas"),
    "fabric.image_1_alt": L("ثلاث عبايات مطرزة معلّقة على قضيب نحاسي", "Three embroidered abayas on a brass rail"),
    "fabric.image_2_alt": L("مخمل عنابي مطرز بخيط ذهبي وبكرات خيط ومقص", "Burgundy velvet embroidered in gold thread, with spools and scissors"),
  },
  {
    "outfit.image": P("scene-outfit"),
    "fabric.image_1": P("scene-abayas"),
    "fabric.image_2": P("scene-embroidery"),
    "newsletter.image": P("scene-silk"),
  },
);

export const CONTENT: LookDefaults = {
  announcement: [L("فساتين وبلوزات وعبايات وأطقم وحقائب وأحذية", "Dresses, tops, abayas, sets, bags and shoes")],
  hero: {
    title: L("الفستان أولًا", "Dress first"),
    line: L("ساتان ومخمل وكتان وقطن، بقصّات طويلة ومتوسطة.", "Satin, velvet, linen and cotton, in maxi and midi cuts."),
    cta: L("افتح الخزانة", "Open the wardrobe"),
    alt: L("فساتين معلّقة على قضيب نحاسي", "Dresses hanging from a brass rail"),
  },
  categories: { title: L("ماذا في الخزانة؟", "What’s in the wardrobe?") },
  products: { primary: { title: L("عُلّق حديثًا", "New on the rail") } },
  newsletter: { title: L("قطعة جديدة على الشمّاعة", "A new piece on the hanger"), line: L("رسالة عند وصول قطع جديدة.", "A message when new pieces arrive.") },
  footer: { line: L("فساتين وبلوزات وعبايات وأطقم وحقائب وأحذية نسائية.", "Women's dresses, tops, abayas, sets, bags and shoes.") },
  about: {
    title: L("خزانة من الأقمشة والألوان", "A wardrobe of fabric and colour"),
    line: L("فساتين وعبايات وأطقم وما يكمّلها.", "Dresses, abayas, sets and what goes with them."),
    text: L(
      "نبيع الأزياء النسائية: فساتين وبلوزات وعبايات وأطقم، ومعها الحقائب والأحذية.\nتجد خامة كل قطعة ومقاساتها وألوانها في صفحتها.",
      "We sell women's fashion: dresses, tops, abayas and sets, with bags and shoes to match.\nEach piece lists its fabric, sizes and colours on its own page.",
    ),
    alt: L("ملابس عنابية ووردية وكريمية معلّقة على قضيب خشبي", "Burgundy, rose and cream garments hanging on a wooden rail"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن مقاس أو خامة أو عن طلبك.", "Ask us about a size, a fabric or your order.") },
  faq: {
    line: L("المقاسات والخامات والطلب.", "Sizes, fabrics and ordering."),
    items: [
      { question: L("أين أجد المقاسات؟", "Where are the sizes?"), answer: L("افتح صفحة القطعة لترى المقاسات والألوان المتاحة.", "Open the piece's page to see the available sizes and colours.") },
      { question: L("كيف أعرف خامة القطعة؟", "How do I know a piece's fabric?"), answer: L("الخامة مكتوبة في وصف كل قطعة.", "The fabric is written in each piece's description.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("scene-rail") }, story: P("scene-rail"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("خِزانة", "Khizana"),
  description: L("فساتين وبلوزات وعبايات وأطقم وحقائب وأحذية نسائية.", "Women's dresses, tops, abayas, sets, bags and shoes."),
  categories: [
    ["dresses", "فساتين", "Dresses", "navy-shirt-dress"],
    ["tops", "بلوزات وقمصان", "Tops", "terracotta-linen-shirt"],
    ["abayas", "عبايات وجلابيات", "Abayas", "maroon-velvet-abaya"],
    ["sets", "أطقم", "Sets", "cream-linen-set"],
    ["bags", "حقائب", "Bags", "tan-leather-tote"],
    ["shoes", "أحذية", "Shoes", "burgundy-kitten-heels"],
  ],
  items: [
    ["rose-maxi-dress", "dresses", "فستان كريب وردي طويل", "Rose crepe maxi dress", 1450, "كريب، أكمام طويلة وحزام من القماش نفسه.", "Crepe, with long sleeves and a belt in the same fabric."],
    ["olive-shirt-dress", "dresses", "فستان قميص زيتي", "Olive shirt dress", 1280, "قطن، ياقة قميص وأزرار حتى الأسفل.", "Cotton, with a shirt collar and buttons to the hem."],
    ["burgundy-velvet-dress", "dresses", "فستان مخمل عنابي", "Burgundy velvet dress", 2350, "مخمل، ياقة V وثنيات جانبية.", "Velvet, with a V neck and side pleats."],
    ["yellow-floral-dress", "dresses", "فستان أصفر بالزهور", "Yellow floral dress", 980, "قطن مطبوع بأكمام منفوخة قصيرة.", "Printed cotton with short puff sleeves."],
    ["sage-wrap-dress", "dresses", "فستان لفّ أخضر فاتح", "Sage wrap dress", 1320, "فستان لفّ بحزام وأكمام متوسطة.", "A wrap dress with a tie belt and elbow-length sleeves."],
    ["emerald-satin-dress", "dresses", "فستان ساتان زمردي", "Emerald satin dress", 2650, "ساتان طويل بكتف واحد وثنيات جانبية.", "Long satin, one-shoulder, with side pleats."],
    ["butter-pleated-blouse", "tops", "بلوزة بليسيه صفراء", "Butter pleated blouse", 690, "ثنيات طولية وأزرار مغلّفة.", "Lengthwise pleats and covered buttons."],
    ["black-floral-dress", "dresses", "فستان شيفون أسود بالورد", "Black floral chiffon dress", 1590, "شيفون مطبوع بأكمام طويلة.", "Printed chiffon with long sleeves."],
    ["terracotta-crepe-set", "sets", "طقم كريب طوبي", "Terracotta crepe set", 1490, "قميص طويل وبنطلون من الكريب.", "A long tunic and trousers in crepe."],
    ["sky-satin-blouse", "tops", "بلوزة ساتان بربطة", "Satin bow blouse", 760, "ساتان أزرق فاتح بربطة عند الياقة.", "Light blue satin with a tie at the collar."],
    ["blue-stripe-dress", "dresses", "فستان مخطط أزرق", "Blue stripe dress", 1150, "قطن مخطط بحزام، طول متوسط.", "Striped cotton with a belt, midi length."],
    ["striped-gabardine-jacket", "tops", "جاكيت جبردين مخطط", "Striped gabardine jacket", 1240, "جبردين بأزرار داكنة وجيبين.", "Gabardine with dark buttons and two pockets."],
    ["navy-shirt-dress", "dresses", "فستان كحلي بأزرار", "Navy button dress", 1190, "قطن بأكمام قصيرة وحزام.", "Cotton with short sleeves and a belt."],
    ["taupe-two-piece-suit", "sets", "بدلة من قطعتين", "Two-piece suit", 2750, "سترة بزر واحد وبنطلون واسع.", "A one-button blazer and wide-leg trousers.", { featured: true }],
    ["ecru-denim-shirt", "tops", "قميص دنيم كريمي", "Cream denim shirt", 740, "دنيم خفيف بجيبين وأزرار من اللون نفسه.", "Light denim with two pockets and matching buttons.", { featured: true }],
    ["brown-hobo-bag", "bags", "حقيبة كتف بنية", "Brown hobo bag", 1380, "جلد بلون بني مع حلقات معدنية.", "Brown leather with metal rings.", { featured: true }],
    ["black-pumps", "shoes", "حذاء أسود بكعب", "Black pumps", 1090, "جلد لامع بمقدمة مدببة وكعب عالٍ.", "Patent leather with a pointed toe and a high heel.", { featured: true }],
    ["maroon-velvet-abaya", "abayas", "عباية مخمل مطرزة", "Embroidered velvet abaya", 3200, "مخمل عنابي بتطريز زهور ذهبي.", "Burgundy velvet with gold floral embroidery.", { sold: 90 }],
    ["black-embroidered-abaya", "abayas", "عباية سوداء مطرزة", "Black embroidered abaya", 2450, "عباية مفتوحة بتطريز ورد على الأطراف.", "An open abaya with rose embroidery along the edges.", { sold: 80 }],
    ["beige-linen-galabeya", "abayas", "جلابية كتان مطرزة", "Embroidered linen galabeya", 1650, "كتان بيج بتطريز عنابي على الأمام والأكمام.", "Beige linen with burgundy embroidery on the front and cuffs.", { sold: 70 }],
    ["cotton-house-dress", "abayas", "جلابية قطن بالورد", "Floral cotton galabeya", 790, "قطن مطبوع بشريط مطرز حول الياقة.", "Printed cotton with an embroidered trim around the neck.", { sold: 60 }],
    ["burgundy-baguette-bag", "bags", "حقيبة كتف عنابية", "Burgundy shoulder bag", 990, "جلد عنابي بسحّاب ذهبي.", "Burgundy leather with a gold zip."],
    ["black-shoulder-bag", "bags", "حقيبة كتف سوداء", "Black shoulder bag", 1250, "جلد أسود بحزام عريض.", "Black leather with a wide strap."],
    ["tan-leather-tote", "bags", "حقيبة يد جلدية", "Tan leather tote", 1690, "جلد عسلي بمقبضين طويلين.", "Tan leather with two long handles."],
    ["cream-quilted-bag", "bags", "حقيبة كريمية مبطّنة", "Cream quilted bag", 1420, "جلد مبطّن بسلسلة ذهبية.", "Quilted leather with a gold chain."],
    ["woven-straw-tote", "bags", "حقيبة قش منسوجة", "Woven straw tote", 720, "قش منسوج بمقبضين مضفورين.", "Woven straw with braided handles."],
    ["burgundy-kitten-heels", "shoes", "حذاء شامواه عنابي", "Burgundy slingbacks", 1150, "شامواه بكعب قصير وحزام خلفي.", "Suede with a kitten heel and a back strap."],
    ["silver-mary-janes", "shoes", "حذاء فضي مسطّح", "Silver flats", 870, "جلد فضي بحزام ومشبك.", "Silver leather with a strap and a buckle."],
    ["gold-strappy-heels", "shoes", "صندل ذهبي بكعب", "Gold strappy heels", 1260, "أحزمة رفيعة ذهبية وكعب عالٍ.", "Thin gold straps and a high heel."],
    ["tan-woven-sandals", "shoes", "صندل جلد منسوج", "Woven leather sandals", 820, "جلد منسوج بمشبك جانبي.", "Woven leather with a side buckle."],
    ["nude-block-heels", "shoes", "صندل بكعب عريض", "Block heel sandals", 940, "حزام رفيع بمشبك وكعب عريض.", "A thin buckled strap and a block heel."],
    ["white-poplin-blouse", "tops", "بلوزة بوبلين بيضاء", "White poplin blouse", 640, "بوبلين قطن بياقة صغيرة وأكمام واسعة.", "Cotton poplin with a small collar and full sleeves."],
    ["cream-linen-set", "sets", "طقم كتان كريمي", "Cream linen set", 1580, "قميص واسع وبنطلون من الكتان.", "A loose shirt and trousers in linen."],
    ["sky-knit-set", "sets", "طقم تريكو أزرق", "Blue knit set", 1360, "سترة وتنورة من التريكو.", "A knitted sweater and skirt."],
    ["sand-linen-set", "sets", "طقم كتان رملي", "Sand linen set", 1520, "قميص وبنطلون بحزام مطاطي.", "A shirt and drawstring trousers."],
    ["rose-velvet-lounge-set", "sets", "طقم مخمل وردي", "Rose velvet set", 1740, "سترة طويلة بحزام وبنطلون من المخمل.", "A long belted jacket and trousers in velvet."],
    ["terracotta-linen-shirt", "tops", "قميص كتان طوبي", "Terracotta linen shirt", 720, "كتان بجيب أمامي وأكمام قابلة للطي.", "Linen with a front pocket and roll-up sleeves."],
    ["blue-stripe-shirt", "tops", "قميص مخطط أزرق", "Blue stripe shirt", 650, "قطن مخطط بقصّة واسعة.", "Striped cotton in a loose cut."],
    ["butter-knit-cardigan", "tops", "كارديجان أصفر", "Butter cardigan", 780, "تريكو ناعم بأزرار كبيرة.", "Fine knit with large buttons."],
    ["cream-tailored-vest", "tops", "صديري كريمي", "Cream tailored vest", 690, "صديري بأزرار مغلّفة وجيبين.", "A waistcoat with covered buttons and two pockets."],
  ],
});
