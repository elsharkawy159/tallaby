/**
 * Minaa's demo shop and its own copy: machines and motors, tools and welding,
 * lifting gear and fasteners, safety wear, and site safety. Every line names
 * what is in the photo: no power figure, load, norm or promise of safety.
 * Pictures: `library-media/editions/minaa/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "minaa";
const P = (slug: string) => editionPhoto(KEY, slug);

const YARD_ALT = L("حاويات ملوّنة مرصوصة، بابا واحدة منها مفتوحان على صناديق خشبية", "Stacked coloured containers, one with its doors open on wooden crates");

export const OWN = ownCopy(
  {
    "products.button": L("كل المنتجات", "All products"),
    "wear.heading": L("خوذ ونظارات وأحذية", "Helmets, goggles, boots"),
    "wear.button": L("كل المنتجات", "All products"),
    "machines.heading": L("مولدات وضواغط ومضخات", "Generators, compressors, pumps"),
    "machines.button": L("كل المنتجات", "All products"),
    "lifting.heading": L("أسلاك وروافع وبراغي", "Wire rope, hoists and bolts"),
    "lifting.button": L("كل المنتجات", "All products"),
    "newsletter.image_alt": YARD_ALT,
  },
  { "lifting.truck": P("cut-forklift"), "newsletter.image": P("scene-yard") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("آلات وعدد ومعدات سلامة", "Machines, tools and safety gear")],
  hero: {
    title: L("معدات الورش والبناء", "Workshop and site gear"),
    line: L("مولدات وعدد كهربائية وروافع ومعدات سلامة.", "Generators, power tools, hoists and safety gear."),
    cta: L("تسوّق المعدات", "Shop the gear"),
    alt: L("مولد كهرباء برتقالي على منصة خشبية معلّقة بخطاف رافعة", "An orange generator on a wooden pallet, hanging from a crane hook"),
  },
  categories: { title: L("للرفع والقطع واللحام", "Lift, cut and weld") },
  products: { primary: { title: L("وصل حديثًا", "Just arrived") } },
  newsletter: { title: L("معدات جديدة", "New gear"), line: L("رسالة عند إضافة آلات أو عدد أو معدات سلامة.", "A message when machines, tools or safety gear are added.") },
  footer: { line: L("آلات وعدد وروافع، ومعدات سلامة للعاملين ومواقع العمل.", "Machines, tools and hoists, with safety gear for workers and sites.") },
  about: {
    title: L("معدات للورش ومواقع العمل", "Gear for workshops and sites"),
    line: L("آلات وعدد وروافع ومعدات سلامة.", "Machines, tools, hoists and safety gear."),
    text: L(
      "نبيع الآلات والمحركات، والعدد الكهربائية ولوازم اللحام، ومعدات الرفع والتثبيت، ومعدات السلامة للعاملين ومواقع العمل.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell machines and motors, power tools and welding gear, lifting gear and fasteners, and safety gear for workers and sites.\nEach product has a page with its description and price.",
    ),
    alt: YARD_ALT,
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("المقاسات والمواصفات والطلب.", "Sizes, specifications and ordering."),
    items: [
      { question: L("أين أجد مواصفات الآلة؟", "Where do I find a machine's specifications?"), answer: L("راجع وصف المنتج في صفحته، أو اسألنا قبل الطلب.", "Check the description on the product's page, or ask us before you order.") },
      { question: L("كيف أختار مقاس الحذاء أو القفازات؟", "How do I choose a boot or glove size?"), answer: L("راجع المقاسات في صفحة المنتج، أو اسألنا عن المقاس قبل الطلب.", "Check the sizes on the product's page, or ask us about the size before you order.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-yard"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("ميناء", "Minaa"),
  description: L("آلات وعدد وروافع، ومعدات سلامة للعاملين ومواقع العمل.", "Machines, tools and hoists, with safety gear for workers and sites."),
  categories: [
    ["machines", "آلات ومحركات", "Machines and motors", "petrol-generator"],
    ["tools", "عدد ولحام", "Tools and welding", "angle-grinder"],
    ["lifting", "رفع وتثبيت", "Lifting and fastening", "chain-hoist"],
    ["wear", "السلامة الشخصية", "Personal safety gear", "white-hard-hat"],
    ["site", "سلامة موقع العمل", "Site safety", "traffic-cone"],
  ],
  // Newest first: the first seven stand in the yard.
  items: [
    ["demolition-hammer", "tools", "مطرقة هدم كهربائية", "Electric demolition hammer", 5900, "مطرقة بإزميل مسطّح ومقبضين.", "A hammer with a flat chisel and two handles.", { featured: true, sold: 20 }],
    ["angle-grinder", "tools", "جلاخة زاوية", "Angle grinder", 1650, "جلاخة بقرص رمادي ومقبض جانبي أسود.", "A grinder with a grey disc and a black side handle.", { sold: 40 }],
    ["welding-machine", "tools", "ماكينة لحام كهربائية", "Electric welding machine", 4300, "ماكينة زرقاء معها كابلان وماسك وكمّاشة.", "A blue machine with two cables, a holder and a clamp.", { sold: 30 }],
    ["fire-extinguisher", "site", "مطفأة حريق حمراء", "Red fire extinguisher", 950, "أسطوانة حمراء بخرطوم ومقبض أسودين.", "A red cylinder with a black hose and handle."],
    ["welding-helmet", "tools", "خوذة لحام سوداء", "Black welding helmet", 480, "خوذة بنافذة داكنة ومقبض ضبط جانبي.", "A helmet with a dark window and a side knob."],
    ["traffic-cone", "site", "قمع مرور برتقالي", "Orange traffic cone", 185, "قمع بقاعدة مربعة وشريطين فاتحين.", "A cone with a square base and two pale bands."],
    ["high-vis-vest", "site", "سترة عاكسة صفراء", "Yellow reflective vest", 110, "سترة شبكية بأشرطة رمادية عاكسة.", "A mesh vest with grey reflective bands."],
    ["steel-wire-rope", "lifting", "لفة سلك فولاذ مجدول", "Coil of steel wire rope", 1850, "سلك مجدول ملفوف ومربوط بثلاثة أشرطة.", "Twisted wire rope, coiled and held by three straps.", { sold: 10 }],
    ["chain-hoist", "lifting", "رافعة سلسلة يدوية", "Manual chain hoist", 3400, "رافعة صفراء بسلاسل وخطافين.", "A yellow hoist with chains and two hooks."],
    ["pallet-truck", "lifting", "رافعة طبالي يدوية", "Hand pallet truck", 12500, "رافعة برتقالية بشوكتين وذراع سحب.", "An orange truck with two forks and a pull handle."],
    ["bolts-and-nuts", "lifting", "براغي وصواميل وحلقات", "Bolts, nuts and washers", 160, "براغي معدنية ومعها صواميل وحلقات.", "Metal bolts with nuts and washers."],
    ["petrol-generator", "machines", "مولد كهرباء بالبنزين", "Petrol generator", 14500, "مولد برتقالي داخل إطار أسود.", "An orange generator in a black frame.", { sold: 25 }],
    ["air-compressor", "machines", "ضاغط هواء بعجلات", "Air compressor on wheels", 9800, "خزان أحمر بمحرك وعدّادين ومقبض دفع.", "A red tank with a motor, two gauges and a push handle."],
    ["pressure-washer", "machines", "غسالة بضغط الماء", "Pressure washer", 4950, "غسالة صفراء بخرطوم ملفوف ومسدس رش.", "A yellow washer with a coiled hose and a spray gun."],
    ["water-pump", "machines", "مضخة مياه زرقاء", "Blue water pump", 11200, "مضخة معدنية متصلة بمحركها.", "A metal pump joined to its motor."],
    ["electric-motor", "machines", "محرك كهربائي", "Electric motor", 6400, "محرك بهيكل مضلّع وقاعدة تثبيت.", "A motor with a ribbed body and a mounting base."],
    ["ball-bearings", "machines", "رولمان بلي بثلاثة مقاسات", "Ball bearings in three sizes", 420, "ثلاث حلقات معدنية بكرات ظاهرة.", "Three metal rings with visible balls."],
    ["white-hard-hat", "wear", "خوذة عمل بيضاء", "White hard hat", 145, "خوذة بحافة أمامية وحزام ضبط خلفي.", "A hat with a front brim and an adjuster at the back.", { sold: 60 }],
    ["safety-goggles", "wear", "نظارات سلامة شفافة", "Clear safety goggles", 95, "نظارات شفافة بحزام أسود.", "Clear goggles with a black strap."],
    ["orange-ear-defenders", "wear", "غطاء أذن برتقالي", "Orange ear defenders", 220, "غطاءان برتقاليان بحشوة سوداء وطوق للرأس.", "Two orange cups with black padding and a headband."],
    ["safety-boots", "wear", "حذاء سلامة برباط", "Lace-up safety boots", 890, "حذاء بلون العسل ومقدمة سوداء.", "Honey-coloured boots with black toes.", { sold: 50 }],
    ["respirator-mask", "wear", "قناع تنفس بفلترين", "Mask with two filters", 380, "قناع رمادي بفلترين مستديرين وأشرطة.", "A grey mask with two round filters and straps."],
    ["coated-work-gloves", "wear", "قفازات عمل مغلّفة", "Coated work gloves", 75, "قفازات رمادية براحة سوداء وحافة صفراء.", "Grey gloves with black palms and a yellow edge."],
    ["safety-harness", "wear", "حزام أمان بأشرطة صفراء", "Harness with yellow straps", 1250, "أشرطة صفراء وسوداء بحلقات وأبازيم معدنية.", "Yellow and black straps with metal rings and buckles."],
  ],
});
