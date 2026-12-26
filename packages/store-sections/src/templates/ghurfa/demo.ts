/**
 * Ghurfa's demo shop and its own copy: sofas, beds, tables, desks, lamps and
 * things for the wall, one category per room. Every line names the piece, its
 * material or its use; no sizes, no promise, no offer. The demo store's name,
 * «غُرفة», keeps its damma, so the copy may say «غرفة». Pictures:
 * `library-media/editions/ghurfa/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "ghurfa";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "lounge.heading": L("كنبة تتسع للجميع", "A sofa for everyone"),
    "lounge.button": L("أثاث غرفة المعيشة", "Living room furniture"),
    "lounge.image_alt": L("كنبة بيج وطاولة حجرية أمام نافذة كبيرة", "A beige sofa and a stone table by a large window"),
    "corners.heading": L("لكل ركن قطعة", "A piece for every corner"),
    "lamps.heading": L("ضوء دافئ من السقف", "Warm light from above"),
    "lamps.button": L("كل وحدات الإضاءة", "All lighting"),
    "frames.heading": L("جدار لا يبقى فارغًا", "No more bare walls"),
    "frames.button": L("كل الديكور", "All decor"),
    "newsletter.image_alt": L("مرآة مقوسة ومزهرية فوق مقعد خشبي", "An arched mirror and a vase on a wooden bench"),
  },
  { "lounge.image": P("scene-lounge"), "newsletter.image": P("scene-mirror") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("كنب وأسرّة وطاولات وإضاءة وديكور", "Sofas, beds, tables, lighting and decor")],
  hero: {
    title: L("أثاث لكل غرفة", "Furniture for every room"),
    line: L("كنب وأسرّة وطاولات ومكاتب، من الخشب والقماش والحجر.", "Sofas, beds, tables and desks in wood, fabric and stone."),
    cta: L("تسوّق الأثاث", "Shop furniture"),
    alt: L("كرسي بذراعين بلون الطوب وأرجل خشبية", "A brick-coloured armchair with wooden legs"),
  },
  categories: { title: L("ادخل من أي باب", "Pick a door") },
  products: { primary: { title: L("أثاث من الأرض إلى السقف", "Floor to ceiling") } },
  newsletter: { title: L("قطعة جديدة وصلت", "A new piece is in"), line: L("رسالة عند وصول أثاث أو ديكور جديد.", "A message when new furniture or decor lands.") },
  footer: { line: L("كنب وأسرّة وطاولات ومكاتب وإضاءة وديكور.", "Sofas, beds, tables, desks, lighting and decor.") },
  about: {
    title: L("أثاث وإضاءة وديكور", "Furniture, lighting and decor"),
    line: L("من الكنبة إلى إطار الصورة.", "From the sofa to the picture frame."),
    text: L(
      "نبيع الكنب والأسرّة والخزائن والطاولات والمكاتب، ومعها الإضاءة والمرايا والمزهريات.\nلكل قطعة صفحة فيها خامتها ولونها وسعرها.",
      "We sell sofas, beds, wardrobes, tables and desks, with lamps, mirrors and vases to go beside them.\nEvery piece has a page with its material, colour and price.",
    ),
    alt: L("كرسي مخملي أخضر بجوار طاولة حجرية ونافذة مقوسة", "A green velvet armchair beside a stone table and an arched window"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن قطعة أو عن طلبك.", "Ask us about a piece or your order.") },
  faq: {
    line: L("المقاسات والخامات والطلب.", "Sizes, materials and ordering."),
    items: [
      { question: L("كيف أعرف أن القطعة تناسب المكان؟", "How do I know a piece will fit?"), answer: L("قِس المكان والباب أولًا، ثم قارنهما بمقاسات القطعة، أو اسألنا قبل الطلب.", "Measure the space and the doorway first, then compare them with the size of the piece, or ask us before you order.") },
      { question: L("كيف أنظّف الخشب؟", "How do I clean wood?"), answer: L("بقطعة قماش ناعمة جافة، وبعيدًا عن الماء الزائد.", "With a soft dry cloth, and as little water as possible.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-corner"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("غُرفة", "Ghurfa"),
  description: L("كنب وأسرّة وطاولات ومكاتب وإضاءة وديكور.", "Sofas, beds, tables, desks, lighting and decor."),
  categories: [
    ["living", "غرفة المعيشة", "Living room", "scene-living"],
    ["bedroom", "غرفة النوم", "Bedroom", "scene-bedroom"],
    ["dining", "غرفة السفرة", "Dining room", "scene-dining"],
    ["office", "المكتب", "Office", "scene-office"],
    ["lighting", "الإضاءة", "Lighting", "scene-lamp"],
    ["decor", "الديكور", "Decor", "scene-vases"],
  ],
  // The first seven stand in the line-up, each at the height of its place there (`STANDING` in sections.ts).
  items: [
    ["oak-sliding-wardrobe", "bedroom", "خزانة ببابين منزلقين", "Sliding oak wardrobe", 24500, "خزانة بلون البلوط ببابين منزلقين.", "An oak-coloured wardrobe with two sliding doors."],
    ["tripod-floor-lamp", "lighting", "مصباح بثلاث أرجل", "Tripod floor lamp", 3400, "أرجل خشبية وغطاء قماش أبيض.", "Wooden legs under a white fabric shade."],
    ["green-velvet-armchair", "living", "كرسي مخمل أخضر", "Green velvet armchair", 9800, "مخمل أخضر داكن وأرجل من خشب الجوز.", "Deep green velvet on walnut legs."],
    ["open-oak-bookcase", "office", "مكتبة مفتوحة", "Open oak bookcase", 7900, "خمسة أرفف مفتوحة بلون البلوط.", "Five open shelves in an oak finish."],
    ["walnut-nightstand", "bedroom", "كومودينو بدرجين", "Two-drawer nightstand", 3600, "خشب جوز ومقابض نحاسية اللون.", "Walnut with brass-coloured knobs."],
    ["boucle-dining-chair", "dining", "كرسي سفرة بوكليه", "Bouclé dining chair", 4200, "قماش بوكليه كريمي وأرجل خشبية.", "Cream bouclé on wooden legs."],
    ["rattan-bar-stool", "dining", "كرسي بار من الروطان", "Rattan bar stool", 3300, "مقعد روطان وأرجل معدنية سوداء.", "A rattan seat on black metal legs."],

    ["oatmeal-three-seat-sofa", "living", "كنبة بيج ثلاثة مقاعد", "Three-seat beige sofa", 28500, "قماش بيج وأرجل خشبية قصيرة.", "Beige fabric on short wooden legs.", { sold: 48 }],
    ["round-travertine-coffee-table", "living", "طاولة قهوة ترافرتين", "Travertine coffee table", 12400, "حجر ترافرتين بسطح دائري.", "Travertine stone with a round top."],
    ["linen-cushion-cover", "living", "كسوة وسادة كتان", "Linen cushion cover", 380, "كتان بلون الرمل بحافة مخيطة.", "Sand-coloured linen with a piped edge."],
    ["l-shape-corner-sofa", "living", "كنبة زاوية رمادية", "Grey corner sofa", 39000, "كنبة زاوية بقماش رمادي ومقعد ممتد.", "Grey fabric with a chaise at one end.", { sold: 41 }],
    ["tv-unit-walnut", "living", "طاولة تلفاز من الجوز", "Walnut TV unit", 11800, "بابان وأرفف مفتوحة في الوسط.", "Two doors with open shelves between them.", { sold: 43 }],
    ["rust-armchair", "living", "كرسي بلون الطوب", "Brick bouclé armchair", 10900, "قماش بوكليه بلون الطوب وأرجل خشبية.", "Brick-coloured bouclé on wooden legs.", { featured: true }],
    ["jute-round-rug", "living", "سجادة جوت مستديرة", "Round jute rug", 2600, "جوت مضفور بلونه الطبيعي.", "Braided jute in its natural colour."],

    ["upholstered-queen-bed", "bedroom", "سرير منجّد", "Upholstered bed", 26800, "ظهر عالٍ مبطّن بقماش بيج.", "A tall headboard in beige fabric.", { sold: 47 }],
    ["cane-dresser", "bedroom", "وحدة أدراج من الخيزران", "Cane-front dresser", 14900, "ستة أدراج بواجهات من الخيزران المنسوج.", "Six drawers with woven cane fronts.", { sold: 46 }],
    ["sage-knit-throw", "bedroom", "غطاء محبوك أخضر", "Sage knitted throw", 1150, "غطاء بغرز كبيرة ولون أخضر هادئ.", "Chunky stitches in a quiet green."],

    ["oval-oak-dining-table", "dining", "طاولة سفرة بيضاوية", "Oval dining table", 16500, "سطح بيضاوي بلون البلوط.", "An oval top in an oak finish.", { sold: 45 }],
    ["walnut-sideboard", "dining", "بوفيه من الجوز", "Walnut sideboard", 17200, "أربعة أبواب مضلّعة من خشب الجوز.", "Four ribbed walnut doors.", { sold: 40 }],

    ["oak-writing-desk", "office", "مكتب بدرج", "Oak writing desk", 7600, "مكتب بلون البلوط ودرج واحد.", "An oak-coloured desk with one drawer.", { sold: 44 }],
    ["ergonomic-office-chair", "office", "كرسي مكتب شبكي", "Mesh office chair", 8900, "ظهر شبكي أسود ومسند رأس وذراعان.", "A black mesh back, headrest and armrests.", { sold: 42 }],

    ["rattan-pendant", "lighting", "مصباح معلّق من الروطان", "Rattan pendant", 2900, "روطان منسوج على شكل قبة.", "Woven rattan in a dome."],
    ["black-dome-pendant", "lighting", "مصباح معلّق أسود", "Black dome pendant", 2200, "أسود من الخارج وذهبي من الداخل.", "Black outside, gold inside."],
    ["glass-globe-pendant", "lighting", "مصباح كرة زجاجية", "Glass globe pendant", 2450, "كرة من الزجاج الشفاف وحلقة نحاسية اللون.", "A clear glass globe with a brass-coloured ring."],
    ["brass-table-lamp", "lighting", "مصباح طاولة نحاسي", "Brass table lamp", 1950, "قاعدة نحاسية اللون وغطاء قماش.", "A brass-coloured base with a fabric shade."],
    ["black-desk-lamp", "lighting", "مصباح مكتب أسود", "Black desk lamp", 1400, "ذراع بمفصلين ورأس متحرك.", "Two joints and a head that turns."],
    ["ribbed-table-lamp", "lighting", "مصباح سيراميك مضلّع", "Ribbed ceramic lamp", 1800, "قاعدة سيراميك بيضاء مضلّعة.", "A ribbed white ceramic base."],
    ["arc-floor-lamp", "lighting", "مصباح أرضي مقوّس", "Arc floor lamp", 4100, "ذراع مقوسة سوداء ورأس مستدير.", "A black curved arm with a round head."],

    ["abstract-canvas-print", "decor", "لوحة تجريدية", "Abstract canvas", 1650, "ألوان ترابية في إطار خشبي.", "Earth colours in a wooden frame."],
    ["rattan-sunburst-mirror", "decor", "مرآة بإطار شمس", "Sunburst mirror", 2100, "مرآة مستديرة بإطار من الروطان.", "A round mirror framed in rattan."],
    ["round-arched-mirror", "decor", "مرآة مقوّسة", "Arched mirror", 3900, "إطار معدني أسود رفيع.", "A thin black metal frame."],
    ["black-frame-set", "decor", "ثلاث لوحات بإطار أسود", "Three black frames", 1200, "ثلاثة مقاسات بإطارات سوداء.", "Three sizes in black frames."],
    ["wood-wall-clock", "decor", "ساعة حائط خشبية", "Wooden wall clock", 890, "وجه من خشب الجوز وعقارب سوداء.", "A walnut face with black hands."],
    ["terracotta-amphora-vase", "decor", "مزهرية فخار", "Terracotta vase", 740, "مزهرية طويلة بلون الفخار.", "A tall vase in terracotta."],
    ["desert-landscape-print", "decor", "لوحة كثبان رملية", "Desert dunes print", 980, "صورة كثبان في إطار خشبي فاتح.", "Dunes in a light wooden frame."],
    ["black-bud-vase-trio", "decor", "ثلاث مزهريات سوداء", "Three black vases", 690, "سيراميك أسود لامع بثلاثة أشكال.", "Glossy black ceramic in three shapes."],
    ["ceramic-candle-holders", "decor", "حاملا شموع من الفخار", "Two clay candle holders", 520, "حاملان بارتفاعين مختلفين.", "Two holders at different heights."],
    ["marble-decor-bowl", "decor", "وعاء رخام", "Marble bowl", 1350, "رخام أبيض بعروق رمادية.", "White marble with grey veins."],
  ],
});
