/**
 * Lamaa's demo jewelry shop and its own copy: rings, earrings, necklaces,
 * bracelets, silver-tone pieces and hair accessories. Names give the shape and
 * the colour ("gold-tone"), never a carat, a real stone or a hallmark; no
 * offer, no promise. Pictures: `library-media/editions/lamaa/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "lamaa";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "loupe.heading": L("نقش تحت العدسة", "Engraving, up close"),
    "links.heading": L("أقراط صغيرة وطويلة", "Studs, hoops and drops"),
    "links.button": L("كل الأقراط", "All earrings"),
    "silver.heading": L("لون فضي لكل يوم", "Everyday silver-tone"),
    "silver.button": L("كل القطع بلون فضي", "All silver-tone pieces"),
    "silver.image_alt": L("خاتم بلون فضي وتموّجات ناعمة على حجر أسود", "A rippled silver-tone ring on black stone"),
  },
  { "silver.image": P("scene-silver"), "newsletter.image": P("scene-plaster") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("خواتم وأقراط وقلائد وأساور وزينة للشعر", "Rings, earrings, necklaces, bracelets and hair pieces")],
  hero: {
    title: L("حجر واحد يكفي", "One stone is enough"),
    line: L("قلائد وخواتم وأقراط بأحجار ملوّنة ولؤلؤ ولمسة ذهبية.", "Necklaces, rings and earrings with coloured stones, pearls and a gold finish."),
    cta: L("تسوّق المجوهرات", "Shop jewelry"),
    alt: L("قلادة بلون ذهبي بحجر أخضر على شكل دمعة", "A gold-tone necklace with a green teardrop stone"),
  },
  categories: { title: L("خاتم أم قلادة؟", "Ring or necklace?") },
  products: { primary: { title: L("صينية المخمل", "The velvet tray") } },
  newsletter: { title: L("جديد الصينية", "New in the tray"), line: L("رسالة عند وصول خاتم أو قلادة جديدة.", "A message when a new ring or necklace arrives.") },
  footer: { line: L("خواتم وأقراط وقلائد وأساور وزينة للشعر.", "Rings, earrings, necklaces, bracelets and hair pieces.") },
  about: {
    title: L("مجوهرات وإكسسوارات", "Jewelry and accessories"),
    line: L("من الخاتم الرفيع إلى القلادة الطويلة.", "From the thinnest ring to the longest chain."),
    text: L(
      "نبيع الخواتم والأقراط والقلائد والأساور وزينة الشعر.\nتجد مقاس كل قطعة ولونها وخامتها في صفحتها.",
      "We sell rings, earrings, necklaces, bracelets and hair pieces.\nEach piece lists its size, colour and material on its own page.",
    ),
    alt: L("قلادتان بلون ذهبي على رخام أبيض", "Two gold-tone necklaces on white marble"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن مقاس أو عن طلبك.", "Ask us about a size or your order.") },
  faq: {
    line: L("المقاسات والعناية والطلب.", "Sizes, care and ordering."),
    items: [
      { question: L("كيف أعرف مقاس الخاتم؟", "How do I find my ring size?"), answer: L("قِس القطر الداخلي لخاتم تملكه، ثم قارنه بالمقاسات في صفحة المنتج.", "Measure the inside width of a ring you own, then compare it with the sizes on the product page.") },
      { question: L("كيف أحافظ على لمعان القطعة؟", "How do I keep a piece shiny?"), answer: L("امسحها بقطعة قماش ناعمة وجافة، وأبعدها عن الماء والعطور.", "Wipe it with a soft, dry cloth and keep it away from water and perfume.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-story"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("لمعة", "Lamaa"),
  description: L("خواتم وأقراط وقلائد وأساور وقطع بلون فضي وزينة للشعر.", "Rings, earrings, necklaces, bracelets, silver-tone pieces and hair accessories."),
  categories: [
    ["rings", "خواتم", "Rings", "pearl-cocktail-ring"],
    ["earrings", "أقراط", "Earrings", "gold-drop-earrings"],
    ["necklaces", "قلائد", "Necklaces", "pearl-pendant-necklace"],
    ["bracelets", "أساور", "Bracelets", "gold-charm-bracelet"],
    ["silver", "بلون فضي", "Silver-tone", "promise-ring"],
    ["hair", "زينة الشعر", "Hair pieces", "pearl-mini-claw-clips"],
  ],
  items: [
    // The first nine lie in the velvet tray, in the shape of its compartments.
    ["gold-coin-layered-necklace", "necklaces", "قلادة طبقتين بعملة", "Layered coin necklace", 890, "سلسلتان بلون ذهبي وتعليقة على شكل عملة، 45 و55 سم.", "Two gold-tone chains with a coin pendant, 45 and 55 cm."],
    ["pearl-cocktail-ring", "rings", "خاتم لؤلؤة كبيرة", "Large pearl ring", 640, "لؤلؤة صناعية كبيرة على خاتم بلون ذهبي.", "One large faux pearl on a gold-tone band.", { sold: 88 }],
    ["gold-signet-ring", "rings", "خاتم بوجه بيضاوي", "Oval signet ring", 520, "وجه بيضاوي أملس يصلح لنقش الحروف.", "A smooth oval face with room for initials."],
    ["pearl-drop-earrings", "earrings", "أقراط لؤلؤ متدلية", "Pearl drop earrings", 460, "لؤلؤ صناعي على شكل قطرة تحت حبة ذهبية.", "Teardrop faux pearls under a gold-tone bead.", { sold: 90 }],
    ["gold-tennis-bracelet", "bracelets", "سوار كريستال رفيع", "Slim crystal bracelet", 980, "صف واحد من الكريستال بقفل مخفي.", "A single row of crystals with a hidden clasp."],
    ["gold-crescent-earrings", "earrings", "أقراط هلال", "Crescent earrings", 390, "هلالان لامعان بلون ذهبي.", "A pair of polished gold-tone crescents."],
    ["gold-bangle-set", "bracelets", "أربع أساور رفيعة", "Four slim bangles", 760, "أربع أساور ملساء بلون ذهبي، تُلبس معًا أو منفردة.", "Four smooth gold-tone bangles, worn together or alone."],
    ["gold-floral-ring", "rings", "خاتم محفور بزهرة", "Flower-engraved ring", 430, "زهرة وأوراق محفورة على خاتم بلون ذهبي.", "A flower and leaves engraved on a gold-tone band."],
    ["crystal-hair-slides", "hair", "مشبكا شعر كريستال", "Crystal hair slides", 280, "مشبكان مرصّعان بالكريستال.", "Two hair slides set with crystals."],
    ["green-teardrop-necklace", "necklaces", "قلادة الدمعة الخضراء", "Green teardrop necklace", 1450, "حجر أخضر مصقول يحيط به إطار من الكريستال.", "A cut green stone framed by crystals.", { featured: true }],
    ["gold-engraved-bangle", "bracelets", "سوار محفور بالأوراق", "Leaf-engraved bangle", 1150, "أوراق وزهور محفورة حول السوار كله.", "Leaves and flowers engraved all the way round."],
    ["crystal-stud-earrings", "earrings", "أقراط كريستال دائرية", "Round crystal studs", 320, "كريستال دائري داخل إطار رفيع.", "Round crystals in a slim frame."],
    ["gold-hoop-earrings", "earrings", "أقراط حلقية عريضة", "Chunky hoops", 410, "حلقتان ممتلئتان بلون ذهبي لامع.", "Full, rounded hoops in polished gold tone.", { sold: 85 }],
    ["gold-drop-earrings", "earrings", "أقراط قطرة بلون ذهبي", "Gold-tone drop earrings", 380, "قطرتان لامعتان على خطّاف رفيع.", "Two polished drops on slim hooks."],
    ["gold-small-hoops", "earrings", "أقراط حلقية صغيرة", "Small hoops", 260, "حلقتان صغيرتان بقفل محكم.", "Two small hoops that click shut."],
    ["gold-stud-earrings", "earrings", "أقراط كرات بلون ذهبي", "Gold-tone ball studs", 210, "كرتان ملساوان بلون ذهبي.", "Two smooth gold-tone balls."],
    ["pearl-pendant-necklace", "necklaces", "قلادة بلؤلؤة واحدة", "Single pearl necklace", 540, "لؤلؤة صناعية على سلسلة رفيعة، 45 سم.", "One faux pearl on a fine chain, 45 cm.", { sold: 82 }],
    ["gold-herringbone-necklace", "necklaces", "قلادة مسطّحة لامعة", "Flat herringbone chain", 720, "سلسلة مسطّحة بسطح أملس كالمرآة.", "A flat chain as smooth as a mirror."],
    ["gold-hand-pendant", "necklaces", "قلادة كف مزخرف", "Filigree hand necklace", 590, "تعليقة كف مفرّغة بزخارف دقيقة.", "An openwork hand pendant with fine detail."],
    ["gold-name-plate-pendant", "necklaces", "قلادة بلوحة ملساء", "Plain tag necklace", 610, "لوحة مستطيلة ملساء على سلسلة متينة.", "A smooth rectangular tag on a solid chain."],
    ["gold-rope-chain", "necklaces", "سلسلة حبل مجدول", "Twisted rope chain", 830, "حلقات مجدولة كالحبل، 50 سم.", "Links twisted like a rope, 50 cm."],
    ["gold-charm-bracelet", "bracelets", "سوار العملات", "Coin charm bracelet", 690, "سبع عملات صغيرة تتدلى من السلسلة.", "Seven small coins hanging from the chain."],
    ["gold-chain-bracelet", "bracelets", "سوار حلقات طويلة", "Long-link bracelet", 480, "حلقات مستطيلة رفيعة بلون ذهبي.", "Slim, long gold-tone links."],
    ["beaded-charm-bracelet", "bracelets", "سوار خرز وردي", "Pink bead bracelet", 240, "خرز بدرجات الوردي وتعليقة دائرية.", "Beads in shades of pink with a round charm."],
    ["gold-twist-ring", "rings", "خاتم مجدول", "Twisted ring", 350, "خاتم رفيع مجدول كالحبل.", "A slim band twisted like a rope."],
    ["gold-wide-band-ring", "rings", "خاتم عريض مطفي", "Wide brushed ring", 470, "سطح عريض بلمسة مطفية.", "A wide band with a brushed finish."],
    ["promise-ring", "silver", "خاتم بحجر أزرق", "Blue stone ring", 560, "حجر أزرق فاتح بين خطين متقاطعين.", "A pale blue stone between two crossing lines."],
    ["silver-heart-pendant-necklace", "silver", "قلادة قلب", "Heart necklace", 490, "قلب صغير ممتلئ على سلسلة بلون فضي.", "A small full heart on a silver-tone chain."],
    ["silver-cuff-bracelet", "silver", "سوار مفتوح", "Open cuff", 620, "سوار عريض مفتوح بسطح لامع.", "A wide open cuff with a polished face."],
    ["stackable-silver-rings", "silver", "ثلاثة خواتم رفيعة", "Three slim rings", 380, "خاتم أملس وخاتم مجدول وخاتم بحجر.", "One plain, one twisted, one with a stone."],
    ["silver-chain-drop-earrings", "silver", "أقراط سلسلة طويلة", "Long chain earrings", 340, "سلسلتان رفيعتان تنتهيان بقطرة.", "Two fine chains ending in a drop."],
    ["leaf-pair-rings", "silver", "خاتمان بنقش أوراق", "Two leaf rings", 700, "خاتمان متطابقان بنقش أوراق.", "A matching pair with a leaf pattern."],
    ["pearl-headband", "hair", "طوق لؤلؤ", "Pearl headband", 360, "طوق مغطى باللؤلؤ الصناعي.", "A headband covered in faux pearls."],
    ["pearl-barrette", "hair", "مشبك لؤلؤ", "Pearl barrette", 190, "ثلاثة صفوف من اللؤلؤ الصناعي.", "Three rows of faux pearls."],
    ["gold-hair-pins-set", "hair", "ستة دبابيس بلون ذهبي", "Six gold-tone hair pins", 120, "ستة دبابيس شعر مموّجة بلون ذهبي.", "Six wavy gold-tone hair pins."],
    ["pearl-mini-claw-clips", "hair", "أربعة مشابك صغيرة", "Four mini claw clips", 230, "أربعة ألوان بصف من اللؤلؤ الصناعي.", "Four colours with a row of faux pearls."],
  ],
});
