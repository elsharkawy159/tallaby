/**
 * Hamra's demo shop and its own copy: lipstick and gloss, eyeshadow and
 * liner, foundation and powder, blush, nail polish, brushes and tools. Every
 * line names the product, its shade or its finish; no brand, no claim about
 * results, no offer. Pictures: `library-media/editions/hamra/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "hamra";
const P = (slug: string) => editionPhoto(KEY, slug);
const SMEAR = P("cut-smear");

export const OWN = ownCopy(
  {
    "fan.heading": L("من البيج إلى الأحمر", "Nude to deep red"),
    "fan.button": L("كل ألوان أحمر الشفاه", "All lipsticks"),
    "compact.heading": L("أساس وبودرة", "Base and powder"),
    "compact.button": L("كل الأساس والبودرة", "All base and powder"),
    "compact.image_alt": L("زجاجة كريم أساس وعلبة بودرة بمرآة على رخام", "A foundation bottle and a mirrored powder compact on marble"),
    "brushes.heading": L("فُرش كثيفة", "Soft, full brushes"),
    "brushes.button": L("كل الفُرش والأدوات", "All brushes and tools"),
    "drips.heading": L("الأكثر مبيعًا", "Best sellers"),
    "newsletter.image_alt": L("مسحات أحمر شفاه وظلال وكريم أساس بألوان مختلفة", "Swatches of lipstick, eyeshadow and foundation in different shades"),
  },
  { "hero.smear": SMEAR, "collections.smear": SMEAR, "compact.image": P("scene-compact"), "newsletter.image": P("scene-smears") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("أحمر شفاه وظلال وأحمر خدود وطلاء أظافر", "Lipstick, eyeshadow, blush and nail polish")],
  hero: {
    title: L("أحمر شفاه لامع", "Glossy red lipstick"),
    line: L("ألوان مطفأة ولامعة وشفافة، من البيج الهادئ إلى الأحمر الداكن.", "Matte, glossy and sheer shades, from quiet nudes to deep reds."),
    cta: L("تسوّق المكياج", "Shop makeup"),
    alt: L("أحمر شفاه في علبة ذهبية وسوداء", "A red lipstick in a gold and black case"),
  },
  categories: { title: L("مسحة من كل لون", "A swipe of every shade") },
  products: { primary: { title: L("افتح لوحة الألوان", "Open the palette") } },
  newsletter: { title: L("لون جديد وصل", "A new shade is in"), line: L("رسالة عند وصول لون أو منتج جديد.", "A message when a new shade or product lands.") },
  footer: { line: L("أحمر شفاه وظلال وكحل وأساس وأحمر خدود وطلاء أظافر وفُرش.", "Lipstick, eyeshadow, liner, foundation, blush, nail polish and brushes.") },
  about: {
    title: L("ألوان في كل درج", "Colour in every drawer"),
    line: L("من أحمر الشفاه إلى فرشاة البودرة.", "From red lipstick to the powder brush."),
    text: L(
      "نبيع أحمر الشفاه والملمّع والظلال والكحل وكريم الأساس وأحمر الخدود وطلاء الأظافر والفُرش.\nلكل منتج صفحة فيها لونه وملمسه وسعره.",
      "We sell lipstick, gloss, eyeshadow, liner, foundation, blush, nail polish and brushes.\nEvery product has a page with its shade, finish and price.",
    ),
    alt: L("علبة ظلال وماسكارا على ساتان وردي", "An eyeshadow palette and mascara on rose satin"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن لون أو عن طلبك.", "Ask us about a shade or your order.") },
  faq: {
    line: L("الألوان والمكونات والطلب.", "Shades, ingredients and ordering."),
    items: [
      { question: L("كيف أختار اللون؟", "How do I choose a shade?"), answer: L("قارن الصورة ووصف اللون في صفحة المنتج، أو اسألنا قبل الطلب.", "Compare the photo and the shade's description on the product page, or ask us before you order.") },
      { question: L("ما الفرق بين المطفأ واللامع؟", "What is the difference between matte and glossy?"), answer: L("المطفأ لونه بلا لمعان، واللامع يعكس الضوء.", "Matte has no shine; glossy reflects the light.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-satin"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("حُمرة", "Hamra"),
  description: L("أحمر شفاه وظلال وكحل وأساس وأحمر خدود وطلاء أظافر وفُرش.", "Lipstick, eyeshadow, liner, foundation, blush, nail polish and brushes."),
  categories: [
    ["lipstick", "أحمر شفاه", "Lipstick", "matte-lipstick"],
    ["eyes", "مكياج العيون", "Eyes", "nude-eyeshadow-palette"],
    ["base", "أساس وبودرة", "Face", "liquid-foundation-bottle"],
    ["blush", "أحمر خدود", "Blush", "blush-compact"],
    ["nails", "طلاء أظافر", "Nail polish", "red-nail-polish"],
    ["tools", "فُرش وأدوات", "Brushes", "makeup-brush-set"],
  ],
  items: [
    ["nude-eyeshadow-palette", "eyes", "علبة ظلال بيج وبني", "Nude shadow palette", 620, "اثنا عشر لونًا من البيج إلى البني، مع مرآة.", "Twelve shades from beige to brown, with a mirror."],
    ["matte-lipstick", "lipstick", "أحمر شفاه مطفأ", "Matte red lipstick", 240, "لون أحمر داكن بلا لمعان.", "A deep red with no shine.", { sold: 41 }],
    ["blush-compact", "blush", "أحمر خدود وردي بمرآة", "Rose blush compact", 260, "بودرة وردية في علبة بمرآة.", "Pressed rose powder in a mirrored case.", { sold: 38 }],
    ["red-nail-polish", "nails", "طلاء أظافر أحمر", "Red nail polish", 95, "أحمر لامع في زجاجة مربعة.", "Glossy red in a square bottle.", { sold: 40 }],
    ["liquid-foundation-bottle", "base", "كريم أساس سائل", "Liquid foundation", 390, "كريم أساس بيج في زجاجة بمضخة.", "Beige foundation in a pump bottle.", { sold: 36 }],
    ["pink-lip-gloss", "lipstick", "ملمّع وردي", "Pink lip gloss", 150, "وردي شفاف بطرف إسفنجي.", "Sheer pink with a sponge tip.", { sold: 37 }],
    ["black-mascara", "eyes", "ماسكارا سوداء", "Black mascara", 210, "ماسكارا سوداء بفرشاة كثيفة.", "Black mascara with a full brush.", { sold: 42 }],
    ["quad-eyeshadow", "eyes", "ظلال بأربعة ألوان", "Copper shadow quad", 340, "نحاسي وبني وذهبي في علبة مربعة.", "Copper, browns and gold in a square case."],
    ["cream-blush", "blush", "أحمر خدود كريمي", "Cream blush", 230, "أحمر خدود كريمي بلون المرجان.", "Coral cream blush in a jar."],
    ["makeup-brush-set", "tools", "طقم فُرش", "Brush set", 780, "سبع فُرش بمقابض سوداء وحلقات ذهبية.", "Seven brushes with black handles and gold rings."],
    ["single-eyeshadow", "eyes", "ظلال ذهبية", "Gold eyeshadow", 170, "لون ذهبي لامع في علبة مستديرة.", "One shimmering gold in a round case."],
    ["pressed-powder-compact", "base", "بودرة مضغوطة", "Pressed powder", 280, "بودرة بيج بمرآة مستديرة.", "Beige powder with a round mirror.", { sold: 35 }],
    ["red-matte-lipstick", "lipstick", "أحمر شفاه بعلبة ذهبية", "Red lipstick, gold case", 320, "أحمر صافٍ في علبة ذهبية.", "A clear red in a gold case.", { featured: true, sold: 39 }],
    ["satin-lipstick", "lipstick", "أحمر شفاه وردي", "Satin pink lipstick", 260, "وردي بلمعة خفيفة في علبة فضية.", "Pink with a soft shine in a silver case.", { featured: true }],
    ["nude-lipstick", "lipstick", "أحمر شفاه بيج وردي", "Nude lipstick", 240, "بني وردي هادئ.", "A quiet brown rose."],
    ["tinted-lip-gloss", "lipstick", "ملمّع بلون الورد", "Rose lip gloss", 160, "وردي فاتح لامع.", "A light, glossy rose."],
    ["shimmer-lip-gloss", "lipstick", "ملمّع ببريق ذهبي", "Shimmer lip gloss", 170, "خوخي ببريق ذهبي.", "Peach with a gold shimmer."],
    ["lip-liner-trio", "lipstick", "ثلاثة أقلام تحديد شفاه", "Three lip liners", 210, "بني ووردي وعنابي.", "Brown, rose and burgundy."],
    ["lip-liner", "lipstick", "قلم تحديد شفاه عنابي", "Burgundy lip liner", 85, "قلم عنابي بسن ناعم.", "A burgundy pencil with a soft tip."],
    ["liquid-eyeliner-pen", "eyes", "محدد عيون سائل", "Liquid eyeliner pen", 165, "أسود بسن رفيع.", "Black, with a fine tip.", { featured: true }],
    ["kohl-pencil", "eyes", "قلم كحل أسود", "Black kohl pencil", 90, "قلم خشبي بسن أسود.", "A wooden pencil with a black tip."],
    ["eyeshadow-palette-12", "eyes", "علبة ظلال بنفسجية", "Plum shadow palette", 640, "اثنا عشر لونًا من الوردي إلى البنفسجي.", "Twelve shades from pink to purple."],
    ["concealer-wand", "base", "خافي عيوب سائل", "Liquid concealer", 190, "بيج فاتح بطرف إسفنجي.", "Light beige with a sponge tip."],
    ["foundation-stick", "base", "كريم أساس صلب", "Foundation stick", 310, "أساس بيج في عبوة تدور.", "Solid beige foundation in a stick."],
    ["liquid-concealer", "base", "خافي عيوب خوخي", "Peach concealer", 185, "لون خوخي في أنبوب طويل.", "A peach shade in a tall tube."],
    ["powder-blush", "blush", "أحمر خدود مرجاني", "Coral powder blush", 245, "بودرة مرجانية في علبة مستديرة.", "Coral powder in a round case.", { featured: true }],
    ["blush-stick", "blush", "أحمر خدود صلب", "Blush stick", 220, "أحمر خدود كريمي وردي في عبوة تدور.", "Creamy pink blush in a stick."],
    ["beige-nail-polish", "nails", "طلاء أظافر بيج", "Beige nail polish", 95, "بيج وردي هادئ.", "A quiet pink beige.", { featured: true }],
    ["top-coat", "nails", "طبقة لامعة شفافة", "Clear top coat", 85, "طبقة شفافة فوق اللون.", "A clear coat over the colour."],
    ["beauty-sponge-trio", "tools", "ثلاث إسفنجات مكياج", "Three makeup sponges", 130, "إسفنج وردي وبيج وأسود.", "Pink, beige and black sponges."],
    ["powder-brush", "tools", "فرشاة بودرة", "Powder brush", 240, "فرشاة كبيرة مستديرة.", "A large round brush."],
    ["brush-roll-case", "tools", "حافظة فُرش ملفوفة", "Brush roll", 950, "حافظة سوداء فيها طقم فُرش.", "A black roll with a full set of brushes."],
    ["eyeshadow-brush", "tools", "فرشاة ظلال", "Eyeshadow brush", 110, "فرشاة مسطحة صغيرة.", "A small flat brush."],
    ["eyelash-curler", "tools", "مشبك رموش ذهبي", "Gold lash curler", 180, "مشبك معدني ذهبي اللون.", "A gold-coloured metal curler."],
  ],
});
