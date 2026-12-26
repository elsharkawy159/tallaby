/**
 * Balsam's demo pharmacy and its own copy: dental care, face and body, first
 * aid, devices, hair and family. Every line names goods on the counter; no
 * medicine, no health claim, no result. Pictures: `library-media/editions/balsam/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "balsam";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "routine.day": L("للصباح", "Morning"),
    "routine.night": L("للمساء", "Evening"),
    "shelf.heading": L("فرشاة ومعجون", "Brush and toothpaste"),
    "shelf.image_alt": L("فرش أسنان في كوب بجوار حوض أبيض", "Toothbrushes in a glass beside a white basin"),
    "aid.heading": L("حقيبة الإسعاف", "First aid basics"),
    "aid.line": L("لاصقات وشاش وكمامات ومعقم وميزان حرارة.", "Plasters, gauze, masks, sanitiser and a thermometer."),
  },
  { "hero.pill": P("cut-capsule"), "shelf.image": P("scene-basin") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("أسنان ووجه وجسم وشعر وأجهزة وإسعافات أولية", "Teeth, face, body, hair, devices and first aid")],
  hero: {
    title: L("كل رفوف العناية", "Everyday care"),
    line: L("شامبو ومرطب ومعجون أسنان ولاصقات في مكان واحد.", "Shampoo, moisturiser, toothpaste and plasters in one place."),
    cta: L("تسوّق الآن", "Shop now"),
    alt: L("زجاجة بمضخة وأنبوب كريم ومرطبان وسيروم وعلبة", "A pump bottle, a cream tube, a jar, a serum and a box"),
  },
  categories: { title: L("افتح أي درج", "Open any drawer") },
  products: { primary: { title: L("جديد على الرف", "New on the counter") } },
  newsletter: { title: L("وصل منتج جديد", "New care products"), line: L("رسالة عند إضافة منتجات عناية جديدة.", "A message when something new reaches the counter.") },
  footer: { line: L("عناية بالأسنان والوجه والجسم والشعر، وأدوات إسعاف أولي.", "Dental, face, body and hair care, and first-aid basics.") },
  about: {
    title: L("أدراج مليئة بالعناية", "Drawers full of care"),
    line: L("أسنان ووجه وشعر وأجهزة وإسعافات أولية.", "Teeth, face, hair, devices and first aid."),
    text: L(
      "نبيع معاجين وفرش الأسنان ومنتجات الوجه والجسم والشعر ومستلزمات الأطفال وأدوات الإسعاف الأولي والأجهزة المنزلية الصغيرة.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell toothpaste and brushes, face, body and hair care, baby basics, first-aid supplies and small home devices.\nEach product has a page with its description and price.",
    ),
    alt: L("طاولة رخامية أمام رفوف زجاجية عليها عبوات بيضاء", "A marble counter in front of glass shelves of white packs"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("المنتجات والأسعار والطلب.", "Products, prices and ordering."),
    items: [
      { question: L("أين أقرأ تفاصيل المنتج؟", "Where do I read about a product?"), answer: L("افتح صفحة المنتج لقراءة وصفه، وراسلنا إن احتجت تفاصيل أكثر.", "Open its page for the description, and write to us if you need more detail.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-story"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("بلسم", "Balsam"),
  description: L("عناية شخصية وأدوات إسعاف أولي وأجهزة منزلية صغيرة.", "Personal care, first-aid basics and small home devices."),
  categories: [
    ["dental", "الأسنان", "Dental", "electric-toothbrush"],
    ["face", "الوجه والجسم", "Face and body", "gel-cleanser-tube"],
    ["first-aid", "إسعافات أولية", "First aid", "bandage-roll"],
    ["devices", "أجهزة", "Devices", "pressure-monitor"],
    ["family", "الشعر والعائلة", "Hair and family", "baby-lotion"],
  ],
  // The first five are the newest; the face products after the first two are the morning's three, one more, and the evening's three.
  items: [
    ["mouthwash-bottle", "dental", "غسول الفم", "Mouthwash", 95, "غسول فم بنكهة النعناع.", "Mint-flavoured mouthwash."],
    ["gel-cleanser-tube", "face", "جل غسول للوجه", "Gel cleanser", 180, "جل رغوي لغسل الوجه.", "A foaming gel for washing the face."],
    ["baby-lotion", "family", "لوشن أطفال", "Baby lotion", 140, "لوشن للأطفال في عبوة بمضخة.", "Baby lotion in a pump bottle.", { featured: true }],
    ["hair-serum", "family", "سيروم للشعر", "Hair serum", 220, "سيروم خفيف للشعر في زجاجة بمضخة.", "Light hair serum in a pump bottle."],
    ["rose-water-toner", "face", "تونر ماء الورد", "Rose water toner", 160, "تونر بماء الورد في زجاجة شفافة.", "Rose water toner in a clear bottle."],
    ["electric-toothbrush", "dental", "فرشاة كهربائية", "Electric toothbrush", 690, "فرشاة أسنان كهربائية برأس قابل للتغيير.", "An electric toothbrush with a changeable head."],
    ["toothpaste-tube", "dental", "معجون أسنان", "Toothpaste", 65, "معجون أسنان بالنعناع.", "Mint toothpaste.", { featured: true }],
    ["dental-floss", "dental", "خيط أسنان", "Dental floss", 45, "خيط أسنان في علبة صغيرة.", "Dental floss in a small case."],
    ["toothbrush-dock", "dental", "فرشاة بقاعدة شحن", "Toothbrush with dock", 850, "فرشاة كهربائية تقف على قاعدة شحن.", "An electric toothbrush that stands on its charging dock."],
    ["foaming-face-cleanser", "face", "رغوة غسول للوجه", "Foaming cleanser", 210, "غسول للوجه يخرج رغوة جاهزة.", "A face wash that comes out as foam."],
    ["vitamin-c-serum", "face", "سيروم فيتامين سي", "Vitamin C serum", 320, "سيروم للوجه في زجاجة بقطارة.", "Face serum in a dropper bottle."],
    ["sunscreen-tube", "face", "واقي شمس", "Sunscreen", 280, "كريم واق من الشمس في أنبوب.", "Sunscreen cream in a tube.", { featured: true }],
    ["lip-balm", "face", "مرطب شفاه", "Lip balm", 55, "مرطب شفاه بلا لون.", "Clear lip balm."],
    ["clay-face-mask-jar", "face", "قناع الطين", "Clay mask", 190, "قناع طين أخضر للوجه.", "A green clay face mask."],
    ["hyaluronic-serum", "face", "سيروم مرطب", "Hydrating serum", 340, "سيروم خفيف للوجه في زجاجة بقطارة.", "Light face serum in a dropper bottle."],
    ["moisturiser-jar", "face", "كريم مرطب", "Moisturiser", 170, "كريم مرطب للوجه والجسم.", "Moisturising cream for face and body."],
    ["first-aid-pouch", "first-aid", "حقيبة إسعافات", "First-aid pouch", 240, "حقيبة قماش بسحّاب لأدوات الإسعاف.", "A zipped fabric pouch for first-aid supplies."],
    ["bandage-roll", "first-aid", "شاش ولاصقات", "Gauze and plasters", 60, "لفة شاش ولاصقات بمقاس واحد.", "A roll of gauze with plasters."],
    ["face-masks-box", "first-aid", "كمامات", "Face masks", 75, "علبة كمامات زرقاء.", "A box of blue face masks."],
    ["hand-sanitiser", "first-aid", "معقم اليدين", "Hand sanitiser", 80, "جل معقم لليدين بمضخة.", "Hand sanitising gel in a pump bottle."],
    ["digital-thermometer", "first-aid", "ميزان حرارة", "Thermometer", 120, "ميزان حرارة رقمي بشاشة صغيرة.", "A digital thermometer with a small screen."],
    ["pressure-monitor", "devices", "جهاز قياس الضغط", "Blood pressure monitor", 1450, "جهاز رقمي لقياس الضغط من الذراع.", "A digital upper-arm blood pressure monitor."],
    ["hair-clipper", "devices", "ماكينة حلاقة", "Hair clipper", 780, "ماكينة حلاقة لاسلكية بمشط.", "A cordless hair clipper with a comb."],
    ["nose-ear-trimmer", "devices", "مشذّب شعر دقيق", "Precision trimmer", 260, "مشذّب صغير برأس دوّار.", "A small trimmer with a rotating head."],
    ["gentle-shampoo", "family", "شامبو", "Shampoo", 130, "شامبو للاستخدام اليومي.", "Shampoo for daily use."],
    ["cream-conditioner-bottle", "family", "بلسم للشعر", "Conditioner", 135, "بلسم كريمي للشعر.", "Creamy hair conditioner."],
    ["paddle-brush", "family", "فرشاة شعر", "Hair brush", 150, "فرشاة شعر عريضة بمقبض خشبي.", "A wide hair brush with a wooden handle."],
    ["vitamin-bottle", "family", "فيتامينات", "Vitamins", 260, "كبسولات فيتامينات في زجاجة.", "Vitamin capsules in a bottle."],
    ["baby-wipes-pack", "family", "مناديل مبللة", "Wet wipes", 50, "عبوة مناديل مبللة بغطاء.", "A pack of wet wipes with a lid."],
    ["glass-baby-bottle", "family", "رضّاعة زجاجية", "Glass baby bottle", 175, "رضّاعة زجاجية بحلمة سيليكون.", "A glass baby bottle with a silicone teat."],
    ["olive-oil-soap", "family", "صابون زيت الزيتون", "Olive oil soap", 40, "قطعة صابون بزيت الزيتون.", "A bar of olive oil soap."],
  ],
});
