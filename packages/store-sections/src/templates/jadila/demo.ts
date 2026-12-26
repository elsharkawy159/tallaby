/**
 * Jadila's demo shop and its own copy: hair oils, shampoos, masks, combs,
 * styling tools and ties. Every line names what is in the bottle or the jar;
 * nothing says what it does to hair. Pictures: `library-media/editions/jadila/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "jadila";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "products.button": L("كل المنتجات", "All products"),
    "oils.heading": L("زيوت بالقطرة", "Oils by the drop"),
    "oils.button": L("كل الزيوت", "All oils"),
    "wash.heading": L("شامبو وبلسم", "Shampoo and conditioner"),
    "wash.button": L("كل أنواع الشامبو", "All shampoos"),
    "wash.image_alt": L("عبوتا شامبو خضراء وكريمية على حافة حوض استحمام بجوار مشط خشبي", "A green and a cream shampoo bottle on the edge of a bath beside a wooden comb"),
    "jars.heading": L("أقنعة وزبدة الشيا", "Masks and shea butter"),
    "jars.button": L("كل الأقنعة", "All masks"),
    "comb.heading": L("مشط وفرشاة", "Comb and brush"),
    "comb.button": L("كل الأمشاط", "All combs"),
    "comb.second": L("مجففات ومكاوي شعر", "Dryers and irons"),
  },
  { "wash.image": P("scene-wash"), "newsletter.image": P("scene-banner") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("زيوت وشامبو وأقنعة شعر وأمشاط وربطات", "Hair oils, shampoos, masks, combs and ties")],
  hero: {
    title: L("زيت بلون العسل", "Oil the colour of honey"),
    line: L("زيوت بالأعشاب، ومعها الشامبو والأقنعة والأمشاط.", "Herbal hair oils, with shampoos, masks and combs."),
    cta: L("تسوّق العناية بالشعر", "Shop hair care"),
    alt: L("عبوة عنبرية بمضخة سوداء يلتف حولها زيت ذهبي وبجوارها غصن إكليل الجبل", "An amber bottle with a black pump, golden oil swirling round it and a sprig of rosemary beside it"),
  },
  categories: { title: L("من الزيت إلى المشط", "From the oil to the comb") },
  products: { primary: { title: L("اربط الضفيرة", "Tie the braid") } },
  newsletter: { title: L("زيوت وأقنعة جديدة", "New oils and masks"), line: L("رسالة عند إضافة زيت أو قناع أو مشط جديد.", "A message when a new oil, mask or comb is added.") },
  footer: { line: L("زيوت وشامبو وأقنعة وأمشاط وأدوات للشعر.", "Oils, shampoos, masks, combs and tools for hair.") },
  about: {
    title: L("كل ما يخص الشعر", "Everything for hair"),
    line: L("زيوت وشامبو وأقنعة وأمشاط.", "Oils, shampoos, masks and combs."),
    text: L(
      "نبيع منتجات العناية بالشعر: الزيوت والشامبو والأقنعة، والأمشاط وأدوات التصفيف والربطات.\nلكل منتج صفحة فيها وصفه وسعره.",
      "We sell hair care: oils, shampoos and masks, with combs, styling tools and ties.\nEach product has a page with its description and price.",
    ),
    alt: L("وعاء نحاسي وزيوت وأعشاب مجففة في أوعية على طاولة رخام", "A copper pot, oils and bowls of dried herbs on a marble table"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن منتج أو عن طلبك.", "Ask us about a product or your order.") },
  faq: {
    line: L("المكونات والاستخدام والطلب.", "Ingredients, use and ordering."),
    items: [
      { question: L("أين أجد مكونات المنتج؟", "Where are the ingredients listed?"), answer: L("راجع وصف المنتج في صفحته، أو اسألنا عن مكوناته قبل الطلب.", "Check the description on the product's page, or ask us about its ingredients before you order.") },
      { question: L("ما الفرق بين الزيت والسيروم؟", "What is the difference between an oil and a serum?"), answer: L("الزيت سائل كثيف يؤخذ بالقطارة أو باليد، والسيروم أخف ويأتي غالبًا في عبوة بمضخة.", "An oil is thick and comes with a dropper or a cap. A serum is lighter and usually comes in a pump bottle.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-story"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("جديلة", "Jadila"),
  description: L("زيوت وشامبو وأقنعة وأمشاط وأدوات للشعر.", "Oils, shampoos, masks, combs and tools for hair."),
  categories: [
    ["oils", "زيوت الشعر", "Hair oils", "argan-hair-oil"],
    ["wash", "شامبو وبلسم", "Shampoo and conditioner", "olive-shampoo-bottle"],
    ["masks", "أقنعة وكريمات", "Masks and creams", "hair-mask-jar"],
    ["combs", "أمشاط وفرش", "Combs and brushes", "wooden-comb"],
    ["tools", "أدوات التصفيف", "Styling tools", "cream-hair-dryer"],
    ["ties", "ربطات ومشابك", "Ties and clips", "tortoise-claw-clip"],
  ],
  // Newest first: the first eight are tied into the braid.
  items: [
    ["tortoise-claw-clip", "ties", "مشبك شعر مرقّط", "Tortoiseshell claw clip", 120, "مشبك عريض بنّي وعنبري بأسنان طويلة.", "A wide brown and amber clip with long teeth."],
    ["silk-scrunchie-set", "ties", "ثلاث ربطات ساتان", "Three satin scrunchies", 150, "ربطات شعر بالعاجي والوردي والبيج.", "Hair ties in ivory, pink and beige."],
    ["knotted-satin-headband", "ties", "طوق ساتان ذهبي", "Gold satin headband", 180, "طوق ساتان ذهبي بعقدة في أعلاه.", "A gold satin headband with a knot on top."],
    ["black-bow-barrette", "ties", "مشبك بعقدة سوداء", "Black bow barrette", 95, "عقدة ساتان سوداء على مشبك معدني.", "A black satin bow on a metal barrette."],
    ["velvet-scrunchie-set", "ties", "ثلاث ربطات مخمل", "Three velvet scrunchies", 140, "ربطات بالأسود والعنابي والأخضر.", "Hair ties in black, burgundy and green."],
    ["cream-claw-clip", "ties", "مشبك شعر كريمي", "Cream claw clip", 110, "مشبك لامع بلون الكريمة.", "A glossy clip the colour of cream."],
    ["satin-bow-scrunchie", "ties", "ربطة ساتان وردية", "Pink scrunchie with a bow", 85, "ربطة ساتان وردية بطرفين طويلين.", "A pink satin scrunchie with two long tails."],
    ["cotton-scrunchie-pack", "ties", "خمس ربطات قطن", "Five cotton scrunchies", 130, "ربطات بدرجات البنّي والكريمي.", "Hair ties in shades of brown and cream."],
    ["argan-hair-oil", "oils", "زيت الأرغان", "Argan oil", 320, "زيت أرغان في عبوة عنبرية بقطارة.", "Argan oil in an amber dropper bottle."],
    ["rosemary-hair-oil", "oils", "زيت إكليل الجبل", "Rosemary oil", 260, "زيت بداخله غصن إكليل الجبل.", "Oil with a sprig of rosemary inside."],
    ["sweet-almond-oil", "oils", "زيت اللوز الحلو", "Sweet almond oil", 210, "زيت لوز في عبوة بغطاء أسود.", "Almond oil in a bottle with a black cap."],
    ["hair-serum-pump", "oils", "سيروم خفيف للشعر", "Light hair serum", 290, "سيروم بلون ذهبي فاتح في عبوة بمضخة.", "A pale gold serum in a pump bottle."],
    ["black-seed-oil", "oils", "زيت حبة البركة", "Black seed oil", 190, "زيت حبة البركة في عبوة صغيرة بقطارة.", "Black seed oil in a small dropper bottle."],
    ["rosemary-drops", "oils", "قطرات إكليل الجبل", "Rosemary drops", 240, "زيت أخضر فاتح في عبوة زجاجية شفافة.", "Pale green oil in a clear glass bottle."],
    ["curly-hair-shampoo", "wash", "شامبو بلون العسل", "Honey-coloured shampoo", 220, "شامبو شفاف في عبوة عنبرية بغطاء يُفتح للأعلى.", "Clear shampoo in an amber bottle with a flip-up lid.", { sold: 30 }],
    ["olive-shampoo-bottle", "wash", "شامبو زيت الزيتون", "Olive oil shampoo", 240, "شامبو في عبوة خضراء بمضخة.", "Shampoo in a green pump bottle."],
    ["cream-conditioner-bottle", "wash", "بلسم شعر كريمي", "Creamy conditioner", 210, "بلسم في عبوة بلون الكريمة.", "Conditioner in a cream bottle."],
    ["olive-shampoo-bar", "wash", "قالب شامبو بالزيتون", "Olive shampoo bar", 110, "شامبو صلب أخضر عليه رسم غصن زيتون.", "A solid green shampoo stamped with an olive branch."],
    ["hair-mist", "wash", "رذاذ شعر معطّر", "Scented hair mist", 230, "رذاذ في زجاجة طويلة بلون النعناع.", "A mist in a tall mint-coloured bottle."],
    ["gentle-shampoo", "wash", "شامبو يومي", "Everyday shampoo", 180, "شامبو في عبوة زرقاء بغطاء أبيض.", "Shampoo in a blue bottle with a white lid."],
    ["hair-mask-jar", "masks", "قناع شعر كريمي", "Creamy hair mask", 280, "قناع أبيض سميك في عبوة واسعة.", "A thick white mask in a wide jar.", { sold: 40 }],
    ["shea-butter", "masks", "زبدة الشيا", "Shea butter", 250, "زبدة شيا طرية في عبوة زجاجية.", "Soft shea butter in a glass jar."],
    ["pomade-jar", "masks", "شمع تصفيف", "Styling wax", 200, "شمع في عبوة عنبرية بغطاء أسود.", "Wax in an amber jar with a black lid."],
    ["green-clay-mask", "masks", "قناع الطين الأخضر", "Green clay mask", 230, "مسحوق طين أخضر يُخلط بالماء.", "Green clay powder to mix with water."],
    ["matte-hair-clay-tin", "masks", "طين تصفيف", "Styling clay", 190, "طين تصفيف في علبة معدنية داكنة.", "Styling clay in a dark metal tin."],
    ["wooden-comb", "combs", "مشط من الخشب", "Wooden comb", 160, "مشط من خشب داكن بأسنان متباعدة.", "A dark wood comb with spaced teeth.", { sold: 20 }],
    ["paddle-brush", "combs", "فرشاة عريضة", "Wide paddle brush", 230, "فرشاة بمقبض خشبي ووسادة زرقاء.", "A brush with a wooden handle and a blue cushion."],
    ["wide-comb", "combs", "مشط واسع الأسنان", "Wide-tooth comb", 60, "مشط أبيض بأسنان متباعدة.", "A white comb with wide-set teeth."],
    ["black-pin-brush", "combs", "فرشاة خشب وأسود", "Wood and black brush", 270, "فرشاة خشبية بأسنان سوداء.", "A wooden brush with black pins."],
    ["barber-comb-set", "combs", "ثلاثة أمشاط سوداء", "Three black combs", 90, "أمشاط بثلاثة أحجام.", "Combs in three sizes."],
    ["cream-hair-dryer", "tools", "مجفف شعر كريمي", "Cream hair dryer", 1450, "مجفف كريمي بحلقات ذهبية اللون.", "A cream dryer with gold-coloured rings."],
    ["ceramic-curling-wand", "tools", "مكواة تجعيد", "Curling wand", 890, "مكواة سوداء مخروطية الشكل.", "A black cone-shaped wand."],
    ["pink-hair-dryer", "tools", "مجفف شعر وردي", "Pink hair dryer", 1250, "مجفف وردي بثلاثة أزرار.", "A pink dryer with three buttons."],
    ["black-hair-straightener", "tools", "مكواة شعر سوداء", "Black hair straightener", 980, "مكواة رفيعة بلوحين طويلين.", "A slim straightener with two long plates."],
    // Last on purpose: the hero already shows it, so the oils band has others.
    ["herbal-hair-oil", "oils", "زيت شعر بالأعشاب", "Herbal hair oil", 360, "زيت ذهبي مع إكليل الجبل في عبوة عنبرية بمضخة.", "Golden oil with rosemary in an amber pump bottle.", { featured: true }],
  ],
});
