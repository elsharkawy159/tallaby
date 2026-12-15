/**
 * Zeina's demo store and its own content (`zeina`, no niche pack: the car
 * interior niche has none yet, `NICHE_TEMPLATES` row `own`).
 *
 * The catalogue is the tree template's (v4), with no ratings and no previous
 * prices (a template shows no invented figures and no offers), and the most
 * ordered piece first, so the newest product is also one the home's
 * best-sellers grid shows. The tree's buyer quotes are gone (a template
 * quotes no buyer), and so is its "the models it fits" line: a template
 * states no fitment fact. `sold90` only orders the best sellers; it is never
 * shown.
 *
 * Photos: Pexels, each checked by eye for the tree template (2026-10-21):
 * seat covers (lace, crochet, plaid, grey), a red steering-wheel wrap,
 * ambient light around a gear lever and a console, hanging air fresheners, a
 * seat-back organiser and rubber mats. No people, no hands and no
 * steering-wheel badges. Hero 19870007 (violet light around a gear lever);
 * the story's old cabin 33496776. No new photo.
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts). Copy follows the template-copywriter skill:
 * no fitment or delivery promises. No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";
import type { TemplateDemo } from "../types";

const PHOTOS = {
  ambientGear: pexels(19870007, 1920),
  ambientGearSmall: pexels(19870007, 900),
  ambientConsole: pexels(12369534, 900),
  laceCover: pexels(33713198, 900),
  crochetCover: pexels(37417135, 900),
  plaidCover: pexels(35867019, 900),
  greySeats: pexels(8886308, 900),
  steeringWrap: pexels(38056693, 900),
  organizer: pexels(30563011, 900),
  backSeat: pexels(30563032, 900),
  stripeScent: pexels(5158247, 900),
  teddyScent: pexels(17037530, 900),
  turboCharm: pexels(31352892, 900),
  floorMat: pexels(28055130, 900),
  vintageCabin: pexels(33496776, 1200),
};

/** Zeina's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("أغطية وإضاءة ومعطرات لداخل السيارة", "Covers, lights and scents for the car interior"),
    L("صور ومقاسات لكل منتج", "Photos and sizes for every product"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  hero: {
    alt: L("إضاءة بنفسجية حول ناقل الحركة", "Purple ambient light around the gear lever"),
    eyebrow: L("لداخل السيارة", "Car interior"),
    title: L("إكسسوارات داخلية للسيارة", "Car interior accessories"),
    line: L("أغطية مقاعد وإضاءة داخلية ومعطرات ومنظمات.", "Seat covers, ambient light, air fresheners and organisers."),
    cta: L("تسوّق الآن", "Shop now"),
    // The bento's note on the violet.
    badges: [L("إضاءة داخلية", "Ambient light"), L("بألوان تختارها", "In colours you choose")],
  },
  categories: { title: L("تسوّق حسب المكان", "Shop by area") },
  products: {
    primary: { title: L("الأكثر طلبًا", "Most ordered"), line: L("أكثر المنتجات طلبًا في المتجر.", "The shop’s most ordered products.") },
  },
  story: {
    alt: L("مقاعد سيارة قديمة بأغطية منقوشة", "Old car seats with patterned covers"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("لمسة لداخل سيارتك", "A touch for your car’s interior"),
    text: L(
      "نختار أغطية مقاعد وإضاءة داخلية ومعطرات ومنظمات، ونكتب المقاس واللون في صفحة كل منتج.",
      "We choose seat covers, ambient lights, scents and organisers, and list the size and colour on every product page.",
    ),
    cta: L("اقرأ حكايتنا", "Read our story"),
  },
  trust: [
    { title: L("صور لكل منتج", "Photos of every product"), line: L("من أكثر من زاوية في صفحته.", "From more than one side, on its page.") },
    { title: L("المقاس واللون", "Size and colour"), line: L("في صفحة كل منتج.", "On every product’s page.") },
    { title: L("قطع لكل مكان", "A piece for every spot"), line: L("للمقاعد والعجلة والأرضية والمرآة.", "For the seats, the wheel, the floor and the mirror.") },
    { title: L("اسألنا", "Ask us"), line: L("تواصل معنا لأي سؤال عن مقاس أو لون.", "Contact us with any question about a size or a colour.") },
  ],
  newsletter: {
    title: L("الجديد لداخل سيارتك", "New for your car’s interior"),
    line: L("رسالة عن أحدث الأغطية والإضاءة والمعطرات في المتجر.", "A letter about the newest covers, lights and scents in the shop."),
  },
  footer: { line: L("أغطية مقاعد وإضاءة ومعطرات لداخل السيارة.", "Seat covers, lights and scents for the car interior.") },
  about: {
    line: L("أغطية مقاعد وإضاءة ومعطرات لداخل السيارة.", "Seat covers, lights and scents for the car interior."),
    alt: L("مقاعد سيارة قديمة بأغطية منقوشة", "Old car seats with patterned covers"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("إكسسوارات لداخل السيارة", "Accessories for the car interior"),
    text: L(
      "نختار أغطية مقاعد وإضاءة داخلية ومعطرات ومنظمات، ونكتب المقاس واللون لكل منتج.\nتواصل معنا لأي سؤال عن مقاس أو لون.",
      "We choose seat covers, ambient lights, scents and organisers, and list the size and colour of every product.\nContact us with any question about a size or a colour.",
    ),
    more: L("تواصل معنا لأي سؤال عن مقاس أو لون.", "Contact us with any question about a size or a colour."),
    cta: L("تسوّق أغطية المقاعد", "Shop seat covers"),
  },
  contact: {
    title: L("أرسل موديل السيارة ولون الفرش", "Send your car model and seat colour"),
    line: L("تواصل معنا لأي سؤال عن مقاس أو لون أو طلب.", "Contact us with any question about a size, a colour or an order."),
    heading: L("تواصل معنا", "Contact us"),
  },
  faq: {
    line: L("المقاسات والألوان والطلبات.", "Sizes, colours and orders."),
    question: L("هل يناسب الغطاء سيارتي؟", "Will the cover suit my car?"),
    answer: L("قارن المقاس في صفحة المنتج بمقاعد سيارتك، وتواصل معنا إن لم تكن متأكدًا.", "Compare the size on the product page with your seats, and contact us if you are not sure."),
    items: [
      { question: L("هل يناسب الغطاء سيارتي؟", "Will the cover suit my car?"), answer: L("قارن المقاس في صفحة المنتج بمقاعد سيارتك، وتواصل معنا إن لم تكن متأكدًا.", "Compare the size on the product page with your seats, and contact us if you are not sure.") },
      { question: L("هل اللون كما في الصور؟", "Is the colour as in the photos?"), answer: L("قد يختلف اللون قليلًا حسب الشاشة.", "It may look a little different on your screen.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store’s policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.ambientGear, tall: PHOTOS.ambientGear },
    story: PHOTOS.vintageCabin,
  },
};

const catalogue = demoStore({
  name: L("زينة عربية", "Zeinet Arabeya"),
  description: L("أغطية مقاعد وإضاءة ومعطرات لداخل السيارة.", "Seat covers, lights and scents for the car interior."),
  categories: [
    ["covers", "أغطية المقاعد والعجلة", "Covers & wraps", PHOTOS.laceCover],
    ["light-scent", "إضاءة ومعطرات", "Light & scent", PHOTOS.ambientConsole],
    ["storage", "منظمات ودواسات", "Storage & floor", PHOTOS.backSeat],
  ],
  products: [
    // The most ordered piece first: the newest is also a best seller (see the header).
    ["striped-air-freshener", "light-scent", "معطر مخطط", "Striped Air Freshener", PHOTOS.stripeScent, 120, { sold90: 240 }],
    ["lace-seat-cover", "covers", "غطاء مقعد دانتيل", "Lace Seat Cover", PHOTOS.laceCover, 850, { isFeatured: true, sold90: 160 }],
    ["red-steering-wrap", "covers", "غطاء عجلة قيادة أحمر", "Red Steering Wheel Wrap", PHOTOS.steeringWrap, 450, { sold90: 205 }],
    ["ambient-light-kit", "light-scent", "إضاءة داخلية بالتحكم من الهاتف", "App-Controlled Ambient Light Kit", PHOTOS.ambientGearSmall, 980, { isFeatured: true, sold90: 36 }],
    ["crochet-seat-cover", "covers", "غطاء مقعد كروشيه", "Crochet Seat Cover", PHOTOS.crochetCover, 690, { sold90: 44 }],
    ["plaid-classic-cover", "covers", "غطاء مقعد كلاسيكي بمربعات", "Classic Plaid Seat Cover", PHOTOS.plaidCover, 1150, { sold90: 28 }],
    ["grey-leather-covers", "covers", "أغطية مقاعد جلد رمادية", "Grey Leather Seat Covers", PHOTOS.greySeats, 2900, { sold90: 52 }],
    ["seat-back-organizer", "storage", "منظم ظهر المقعد", "Seat-Back Organiser", PHOTOS.organizer, 520, { sold90: 88 }],
    ["rubber-floor-mats", "storage", "دواسات مطاطية", "Rubber Floor Mats", PHOTOS.floorMat, 950, { sold90: 70 }],
    ["teddy-air-freshener", "light-scent", "معلّقة دبدوب معطرة", "Teddy Hanging Freshener", PHOTOS.teddyScent, 95, { sold90: 130 }],
    ["turbo-mirror-charm", "light-scent", "معلّقة تيربو للمرآة", "Turbo Mirror Charm", PHOTOS.turboCharm, 180, { inStock: false, sold90: 60 }],
  ],
});

/** No ratings and no previous prices: a template shows no invented figures and no offers. */
export const DEMO: TemplateDemo = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null, compareAtPrice: null })) };
