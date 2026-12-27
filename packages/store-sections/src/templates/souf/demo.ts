/**
 * Souf's demo shop and its own copy: crochet toys, bags and clothes, pieces
 * for the home, yarn and tools, embroidery. Every line names what is in the
 * photo: colour, shape and what is in the set; no material, size, hours of
 * work or service. Pictures: `library-media/editions/souf/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "souf";
const P = (slug: string) => editionPhoto(KEY, slug);

const CHAIR_ALT = L("غطاء كروشيه بمربعات ملوّنة على كرسي بني، وبجانبه سلة فيها كرات خيوط", "A crochet blanket in coloured squares on a brown armchair, beside a basket of yarn balls");

export const OWN = ownCopy(
  {
    "products.button": L("كل المنتجات", "All products"),
    "pegs.heading": L("لكل يوم", "For every day"),
    "pegs.button": L("كل المنتجات", "All products"),
    "basket.heading": L("قطعتك القادمة", "Your next piece"),
    "hoops.heading": L("تفاصيل بالإبرة والخيط", "Needle and thread details"),
    "hoops.button": L("كل المنتجات", "All products"),
    "newsletter.image_alt": CHAIR_ALT,
  },
  {
    "basket.image": P("cut-yarn"),
    "newsletter.image": P("scene-armchair"),
  },
);

export const CONTENT: LookDefaults = {
  announcement: [L("كروشيه وتريكو وتطريز وخيوط وأدوات", "Crochet, knitting, embroidery, yarn and tools")],
  hero: {
    title: L("قطع من خيط وإبرة", "Made with yarn and thread"),
    line: L("دمى وحقائب وملابس ومفروشات، ومعها خيوط وأدوات.", "Toys, bags, clothes and pieces for the home, with yarn and tools."),
    cta: L("تسوّق القطع", "Shop the pieces"),
    alt: L("زرافة كروشيه صفراء جالسة، وبجانبها كرة خيط صفراء", "A yellow crochet giraffe sitting beside a yellow ball of yarn"),
  },
  categories: { title: L("كل ما يبدأ بخيط", "It all starts with yarn") },
  products: { primary: { title: L("أحدث القطع", "Newest pieces") } },
  newsletter: { title: L("أخبار القطع الجديدة", "News about new pieces"), line: L("رسالة على بريدك عند وصول قطع جديدة.", "An email when new pieces arrive.") },
  footer: { line: L("كروشيه وتريكو وتطريز وخيوط وأدوات.", "Crochet, knitting, embroidery, yarn and tools.") },
  about: {
    title: L("كروشيه وتطريز", "Crochet and embroidery"),
    line: L("قطع جاهزة، وخيوط وأدوات.", "Finished pieces, yarn and tools."),
    text: L(
      "نبيع دمى وحقائب وملابس ومفروشات بالكروشيه والتريكو، وقطعًا مطرّزة، ومعها خيوط وإبر وأدوات.\nلكل منتج صفحة فيها صوره ووصفه وسعره.",
      "We sell crocheted and knitted toys, bags, clothes and pieces for the home, embroidered pieces, and yarn, hooks and tools.\nEach product has a page with its photos, description and price.",
    ),
    alt: CHAIR_ALT,
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن قطعة أو لون أو طلب.", "Ask us about a piece, a colour or an order.") },
  faq: {
    line: L("الغسيل ومحتويات المجموعات والطلب.", "Washing, what is in each set and ordering."),
    items: [
      { question: L("كيف أغسل القطعة؟", "How do I wash a piece?"), answer: L("تختلف الطريقة من خيط إلى آخر. راجع وصف المنتج، أو اسألنا قبل الغسيل.", "It depends on the yarn. Check the product's description, or ask us before washing.") },
      { question: L("ماذا يوجد في كل مجموعة؟", "What is in each set?"), answer: L("محتويات المجموعة مكتوبة في صفحة المنتج، وتظهر في صوره.", "The product's page lists what is in the set, and its photos show it.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-armchair"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("صوف", "Souf"),
  description: L("كروشيه وتريكو وتطريز وخيوط وأدوات.", "Crochet, knitting, embroidery, yarn and tools."),
  // The second hangs on the pegs, the fourth lies in the basket, the fifth is on the hoops.
  categories: [
    ["toys", "دمى كروشيه", "Crochet toys", "crochet-hedgehog"],
    ["wear", "حقائب وملابس", "Bags and clothes", "granny-square-bag"],
    ["home", "للمنزل", "For the home", "crochet-cushion"],
    ["yarn", "خيوط وأدوات", "Yarn and tools", "wool-yarn-set"],
    ["embroidery", "تطريز", "Embroidery", "embroidered-flower-hoop"],
  ],
  // Newest first: the first eight are the squares of the blanket, the first of them the largest.
  items: [
    ["granny-square-blanket", "home", "غطاء بمربعات ملوّنة", "Granny square blanket", 1850, "مربعات بألوان كثيرة وحواف بنية.", "Squares in many colours with brown edges.", { sold: 32 }],
    ["crochet-whale", "toys", "حوت أزرق كروشيه", "Blue crochet whale", 390, "ظهر أزرق وبطن أبيض ونافورة صغيرة.", "A blue back, a white belly and a small spout.", { sold: 44 }],
    ["crochet-flower-pot", "home", "زهرة دوّار شمس في أصيص", "Sunflower in a pot", 340, "زهرة صفراء وورقتان في أصيص بني.", "A yellow flower and two leaves in a brown pot.", { sold: 51 }],
    ["crochet-hedgehog", "toys", "قنفذ كروشيه", "Crochet hedgehog", 420, "وجه كريمي وأشواك بنية محبوكة.", "A cream face and brown crocheted spikes.", { sold: 38 }],
    ["crochet-cushion", "home", "وسادة بزهرة دوّار الشمس", "Sunflower cushion", 560, "زهرة صفراء كبيرة وأربع ورقات خضراء.", "A big yellow flower and four green leaves.", { sold: 29 }],
    ["crochet-giraffe", "toys", "زرافة كروشيه", "Crochet giraffe", 450, "بقع بنية وقرنان صغيران وذيل.", "Brown spots, two little horns and a tail.", { sold: 63 }],
    ["crochet-chick", "toys", "كتكوت أصفر كروشيه", "Yellow crochet chick", 320, "منقار برتقالي وقدمان صغيرتان.", "An orange beak and two little feet.", { sold: 47 }],
    ["crochet-coasters", "home", "ست قواعد أكواب ملوّنة", "Six coloured coasters", 210, "ستة ألوان بحواف متموجة.", "Six colours with scalloped edges.", { sold: 58 }],
    ["granny-square-bag", "wear", "حقيبة بمربعات ملوّنة", "Granny square bag", 780, "مربعات ملوّنة ومقبضان بنيان.", "Coloured squares and two brown handles.", { sold: 55 }],
    ["granny-square-cardigan", "wear", "كارديجان بمربعات ملوّنة", "Granny square cardigan", 1650, "أربعة أزرار وحواف بنية مضلّعة.", "Four buttons and ribbed brown edges.", { sold: 24 }],
    ["orange-net-bag", "wear", "حقيبة شبكية برتقالية", "Orange net bag", 380, "شبكة واسعة ومقبضان طويلان.", "An open net and two long handles.", { sold: 49 }],
    ["crochet-bucket-hat", "wear", "قبعة كروشيه مخططة", "Striped crochet hat", 360, "خطوط برتقالية وخضراء وكريمية.", "Orange, green and cream stripes.", { sold: 41 }],
    ["round-raffia-bag", "wear", "حقيبة دائرية بلون القش", "Round straw-coloured bag", 690, "شكل دائري وحمالة طويلة.", "A round shape and a long strap.", { sold: 36 }],
    ["crochet-purse", "wear", "حقيبة يد خضراء بإطار معدني", "Green purse with a metal frame", 620, "مقبض محبوك وقفل يُغلق بالضغط.", "A crocheted handle and a kiss-lock clasp.", { sold: 27 }],
    ["chunky-knit-scarf", "wear", "وشاح تريكو كريمي", "Cream knitted scarf", 520, "حبكة سميكة وشراشيب على الطرف.", "A chunky knit with a fringe at the end.", { sold: 33 }],
    ["crochet-baby-booties", "wear", "حذاء أطفال كروشيه أخضر", "Green crochet baby booties", 260, "حزام صغير وزر على كل فردة.", "A small strap and a button on each one.", { sold: 46 }],
    ["wool-yarn-set", "yarn", "ست كرات خيوط ملوّنة", "Six balls of yarn", 480, "أصفر وبرتقالي وأخضر وبترولي وبني وأبيض.", "Yellow, orange, green, teal, brown and white.", { sold: 72 }],
    ["wooden-crochet-hooks", "yarn", "ثماني إبر كروشيه خشبية", "Eight wooden crochet hooks", 290, "ثمانية مقاسات من الرفيعة إلى السميكة.", "Eight sizes, from thin to thick.", { sold: 66 }],
    ["bamboo-knitting-needles", "yarn", "إبرتا تريكو خشبيتان", "Pair of wooden knitting needles", 170, "طرف مدبّب ورأس مستدير لكل إبرة.", "A pointed tip and a round end on each.", { sold: 53 }],
    ["knitting-tool-kit", "yarn", "حافظة أدوات للتريكو والكروشيه", "Knitting and crochet tool roll", 430, "مقص وعلّامات غرز وشريط قياس وإبر.", "Scissors, stitch markers, a tape measure and needles.", { sold: 39 }],
    ["embroidered-flower-hoop", "embroidery", "لوحة زهور مطرّزة", "Embroidered flower hoop", 540, "زهور برية ملوّنة داخل طارة خشبية.", "Coloured wild flowers in a wooden hoop.", { sold: 42 }],
    ["cross-stitch-kit", "embroidery", "مجموعة تطريز طائر", "Bird cross-stitch kit", 460, "طارة وقماش وإبرة وسبع لفات خيط.", "A hoop, fabric, a needle and seven skeins of thread.", { sold: 37 }],
    ["embroidery-floss-set", "embroidery", "اثنتا عشرة لفة خيط تطريز", "Twelve skeins of embroidery thread", 230, "ألوان دافئة من العنابي إلى الكريمي والبني.", "Warm colours, from burgundy to cream and brown.", { sold: 61 }],
    ["embroidered-linen-pouch", "embroidery", "حقيبة صغيرة بغصن زيتون", "Olive branch pouch", 310, "غصن زيتون مطرّز وسحّاب بلون ذهبي.", "An embroidered olive branch and a gold-coloured zip.", { sold: 45 }],
  ],
});
