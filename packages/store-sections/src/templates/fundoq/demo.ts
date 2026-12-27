/**
 * Fundoq's demo shop and its own copy: kitchen and serving, tableware,
 * takeaway packaging, linen and room supplies, reception and carts. Every line
 * names what is in the photo: no capacity, material claim or service.
 * Pictures: `library-media/editions/fundoq/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "fundoq";
const P = (slug: string) => editionPhoto(KEY, slug);

const DESK_ALT = L("مكتب استقبال بلون النبيذ عليه جرس ذهبي، وخلفه رف خشبي للمفاتيح", "A wine-red reception desk with a golden bell, and a wooden key rack behind it");

export const OWN = ownCopy(
  {
    "collections.button": L("كل المنتجات", "All products"),
    "products.button": L("كل المنتجات", "All products"),
    "kitchen.heading": L("للمطبخ والتقديم", "Kitchen and serving"),
    "table.heading": L("على المائدة", "On the table"),
    "packaging.heading": L("لتغليف الطلبات", "Packed to go"),
    "packaging.button": L("كل المنتجات", "All products"),
    "linen.heading": L("مناشف وبياضات", "Towels and linen"),
    "newsletter.image_alt": DESK_ALT,
  },
  { "kitchen.cloche": P("cut-cloche"), "packaging.bell": P("cut-bell"), "newsletter.image": P("scene-lobby") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("مستلزمات مطاعم ومقاهٍ وفنادق", "Restaurant, café and hotel supplies")],
  hero: {
    title: L("تجهيزات المطاعم والفنادق", "Restaurant and hotel supplies"),
    line: L("أطباق وأكواب، وعلب للطلبات، ومناشف، ومعدات للمطبخ.", "Plates and cups, takeaway boxes, towels and kitchen gear."),
    cta: L("تسوّق المنتجات", "Shop products"),
    alt: L("عربة أمتعة ذهبية عليها مناشف وأطباق وأكواب وعلب كرتون", "A golden luggage trolley loaded with towels, plates, cups and cardboard boxes"),
  },
  categories: { title: L("اختر القسم", "Choose a category") },
  products: { primary: { title: L("وصل حديثًا", "Just arrived") } },
  newsletter: { title: L("جديدنا على بريدك", "New items by email"), line: L("رسالة عند إضافة منتجات للمطبخ أو المائدة أو الغرف.", "A message when we add items for the kitchen, table or rooms.") },
  footer: { line: L("مستلزمات للمطاعم والمقاهي والفنادق، وعلب وأكياس للطلبات.", "Supplies for restaurants, cafés and hotels, with boxes and bags for takeaway.") },
  about: {
    title: L("للمطعم والمقهى والغرف", "For restaurants, cafés and rooms"),
    line: L("مستلزمات للضيافة والتغليف.", "Hospitality and packaging supplies."),
    text: L(
      "نبيع معدات المطبخ والتقديم، وأدوات المائدة، وعلب الطلبات وأكياسها، والمناشف ومستلزمات الغرف، وعربات الأمتعة والتنظيف.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell kitchen and serving gear, tableware, takeaway boxes and bags, towels and room supplies, and luggage and housekeeping carts.\nEach product has a page with its description and price.",
    ),
    alt: DESK_ALT,
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("المقاسات والكميات والطلب.", "Sizes, quantities and ordering."),
    items: [
      { question: L("كم قطعة في العبوة؟", "How many pieces are in a pack?"), answer: L("راجع عدد القطع في صفحة المنتج، أو اسألنا قبل الطلب.", "Check the number of pieces on the product's page, or ask us before you order.") },
      { question: L("كيف أختار مقاس العلب والأكواب؟", "How do I choose a box or cup size?"), answer: L("راجع المقاسات في صفحة المنتج، أو اسألنا عن المقاس المناسب.", "Check the sizes on the product's page, or ask us about the right size.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-lobby"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("فندق", "Fundoq"),
  description: L("مستلزمات للمطاعم والمقاهي والفنادق، وعلب وأكياس للطلبات.", "Supplies for restaurants, cafés and hotels, with boxes and bags for takeaway."),
  categories: [
    ["kitchen", "المطبخ والتقديم", "Kitchen and serving", "planetary-mixer"],
    ["tableware", "أدوات المائدة", "Tableware", "white-plates-stack"],
    ["packaging", "التغليف", "Packaging", "kraft-paper-bags"],
    ["linen", "البياضات والغرف", "Linen and rooms", "white-bath-towels"],
    ["reception", "الاستقبال والعربات", "Reception and carts", "desk-bell"],
  ],
  // Newest first: the first seven stand in the key rack.
  items: [
    ["luggage-trolley", "reception", "عربة أمتعة ذهبية", "Golden luggage trolley", 14500, "إطار مقوّس وقاعدة بلون النبيذ وأربع عجلات.", "An arched frame, a wine-red base and four wheels.", { featured: true, sold: 12 }],
    ["linen-napkins", "linen", "مناديل قماش بلون النبيذ", "Wine-red cloth napkins", 320, "أربعة مناديل مطوية.", "Four folded napkins.", { sold: 40 }],
    ["toiletry-bottles", "linen", "عبوات استحمام بنية", "Amber toiletry bottles", 290, "أربع عبوات بأغطية سوداء على صينية بيضاء.", "Four bottles with black caps on a white tray."],
    ["kraft-paper-bags", "packaging", "أكياس ورق بمقابض", "Paper bags with handles", 240, "مقاسان من الورق البني بمقابض مجدولة.", "Two sizes in brown paper with twisted handles.", { sold: 55 }],
    ["salt-pepper-mills", "tableware", "مطحنتا ملح وفلفل", "Salt and pepper mills", 460, "مطحنتان خشبيتان بمقبضين معدنيين.", "Two wooden mills with metal knobs."],
    ["striped-paper-straws", "packaging", "شفاطات ورقية مخططة", "Striped paper straws", 90, "خطوط بلون النبيذ والكريم.", "Wine-red and cream stripes."],
    ["coffee-cups-stack", "tableware", "فناجين قهوة بأطباقها", "Coffee cups and saucers", 620, "أربعة فناجين بيضاء بأربعة أطباق.", "Four white cups with four saucers.", { sold: 35 }],
    ["steel-pitcher", "kitchen", "إبريق ماء معدني", "Metal water pitcher", 480, "إبريق لامع بمقبض منحنٍ.", "A shiny pitcher with a curved handle.", { sold: 18 }],
    ["planetary-mixer", "kitchen", "عجانة كوكبية", "Planetary mixer", 28500, "وعاء معدني وشبكة واقية وذراع جانبية.", "A metal bowl, a wire guard and a side lever.", { sold: 8 }],
    ["chafing-dish", "kitchen", "سخان بوفيه بغطاء", "Chafing dish with lid", 2950, "حوض مستطيل بغطاء مفصلي ورف سفلي.", "A rectangular pan with a hinged lid and a lower shelf."],
    ["cloche-tray", "kitchen", "غطاء تقديم وصينية", "Serving dome and tray", 1150, "غطاء لامع بمقبض كروي على صينية مستديرة.", "A shiny dome with a ball knob on a round tray."],
    ["steel-prep-table", "kitchen", "طاولة تحضير معدنية", "Metal prep table", 7400, "طاولة برف سفلي وحافة خلفية مرتفعة.", "A table with a lower shelf and a raised back edge."],
    ["white-plates-stack", "tableware", "أطباق مائدة بيضاء", "White dinner plates", 780, "أطباق مستديرة بحافة عريضة.", "Round plates with wide rims.", { sold: 60 }],
    ["cutlery-set", "tableware", "شوكة وسكين وملعقة", "Fork, knife and spoon", 210, "أدوات معدنية في حامل أبيض.", "Metal cutlery in a white holder.", { sold: 45 }],
    ["water-glasses", "tableware", "ستة أكواب زجاجية", "Six water glasses", 270, "أكواب شفافة بقاعدة سميكة.", "Clear glasses with thick bases."],
    ["menu-holders", "tableware", "حوامل قوائم خشبية", "Wooden menu holders", 260, "ثلاثة حوامل ومعها بطاقات فارغة.", "Three holders with blank cards."],
    ["pizza-boxes", "packaging", "علب بيتزا", "Pizza boxes", 310, "علب كرتون بنية مسطحة.", "Flat brown cardboard boxes.", { sold: 70 }],
    ["paper-coffee-cups", "packaging", "أكواب ورق بأغطية", "Paper cups with lids", 190, "ثلاثة مقاسات بيضاء بأغطية سوداء.", "Three white sizes with black lids.", { sold: 65 }],
    ["kraft-takeaway-boxes", "packaging", "علب كرتون للوجبات", "Cardboard meal boxes", 280, "علب بنية بغطاء متصل.", "Brown boxes with attached lids."],
    ["white-bath-towels", "linen", "مناشف حمام بيضاء", "White bath towels", 640, "ثلاث مناشف مطوية بشريط منسوج.", "Three folded towels with a woven band.", { sold: 50 }],
    ["bathrobe-slippers", "linen", "رداء حمام وخف", "Bathrobe and slippers", 980, "رداء بنسيج مربعات وحزام، ومعه خف أبيض.", "A waffle-weave robe with a belt, and white slippers."],
    ["white-pillows", "linen", "وسادتان بيضاوان", "Two white pillows", 560, "وسادتان بحافة مخيطة.", "Two pillows with stitched edges."],
    ["housekeeping-cart", "reception", "عربة تنظيف الغرف", "Housekeeping cart", 9800, "ثلاثة أرفف وسلة قماش وعجلات.", "Three shelves, a fabric bag and wheels."],
    ["desk-bell", "reception", "جرس استقبال", "Reception bell", 240, "جرس ذهبي على قاعدة خشبية.", "A golden bell on a wooden base."],
  ],
});
