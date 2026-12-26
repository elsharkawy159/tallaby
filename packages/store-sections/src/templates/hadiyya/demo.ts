/**
 * Hadiyya's demo store and its own copy: candles, ceramics, knitting, wood and
 * gift boxes. Every line names what is in the picture; nothing promises
 * wrapping, a note, a delivery or an offer, or says who made the piece.
 * Pictures: `library-media/editions/hadiyya/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "hadiyya";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "candles.heading": L("شموع على النافذة", "Candles in the window"),
    "candles.image_alt": L("شموع مضاءة وصابون وخزامى على حافة نافذة عند الغروب", "Lit candles, soap and lavender on a window sill at dusk"),
    "ceramics.heading": L("أكواب وأطباق خزفية", "Mugs, plates and pots"),
    "knitting.heading": L("غرزة بعد غرزة", "Stitch by stitch"),
    "ribbons.heading": L("هدايا على شريط", "Gifts on a ribbon"),
    "newsletter.image_alt": L("طاولة عليها علبة هدايا ولفّات ورق ومقص وشرائط", "A table with a gift box, rolls of paper, scissors and ribbons"),
  },
  { "candles.image": P("scene-window"), "newsletter.image": P("scene-table") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("شموع وخزف وحياكة وعلب هدايا", "Candles, ceramics, knitting and gift boxes")],
  hero: {
    title: L("ماذا بداخل العلبة؟", "What's in the box?"),
    line: L("شموع وأكواب خزفية وقطع محبوكة، كلها تصلح هدية.", "Candles, ceramic mugs and knitted pieces, all good to give."),
    cta: L("تسوّق الهدايا", "Shop gifts"),
    alt: L("علبة كرتون مفتوحة بشريط ساتان، فيها شمعة وكوب خزفي وزهور مجففة", "An open cardboard box with a satin bow, holding a candle, a ceramic mug and dried flowers"),
  },
  categories: { title: L("شمع وطين وصوف", "Wax, clay and wool") },
  products: { primary: { title: L("كومة هدايا", "A pile of presents") } },
  newsletter: { title: L("وصلت قطع جديدة", "New pieces are in"), line: L("رسالة عند وصول شموع وخزف وقطع محبوكة جديدة.", "A message when new candles, ceramics and knitting arrive.") },
  footer: { line: L("شموع وخزف وحياكة وعلب هدايا.", "Candles, ceramics, knitting and gift boxes.") },
  about: {
    title: L("متجر للهدايا", "A shop for gifts"),
    line: L("شموع وخزف وحياكة وخشب.", "Candles, ceramics, knitting and wood."),
    text: L(
      "نختار قطعًا صغيرة تصلح هدية: شموعًا وصابونًا وأكوابًا خزفية وزهورًا محبوكة وعلبًا بألوان مختلفة.\nتجد وصف كل قطعة وصورها في صفحتها.",
      "We choose small things that are good to give: candles and soap, ceramic mugs, knitted flowers and boxes in many colours.\nEach piece has its photos and description on its page.",
    ),
    alt: L("ثلاث علب هدايا فوق بعضها على طاولة خشبية بجوار زهور وردية", "Three gift boxes stacked on a wooden table beside pink flowers"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن قطعة أو عن طلبك.", "Ask us about a piece or your order.") },
  faq: {
    line: L("اختيار الهدية والطلب والتوصيل.", "Choosing a gift, ordering and delivery."),
    items: [
      { question: L("كيف أختار هدية؟", "How do I choose a gift?"), answer: L("ابدأ بالقسم الأقرب إلى ذوق من ستهديه، ثم اقرأ وصف القطعة وشاهد صورها.", "Start with the category closest to their taste, then read the piece's description and look at its photos.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-stack"), custom: OWN.photos },
};

/** The newest eight are piled up; candles, ceramics and knitting have a band each; the best sellers (`sold`) lie on the ribbons. No product is in two bands. */
export const DEMO = flagshipDemo({
  key: KEY,
  name: L("هديّة", "Hadiyya"),
  description: L("شموع وخزف وحياكة وعلب هدايا.", "Candles, ceramics, knitting and gift boxes."),
  categories: [
    ["candles", "شموع وصابون", "Candles and soap", "pillar-candles"],
    ["ceramics", "خزف", "Ceramics", "blue-brush-teapot"],
    ["knitting", "حياكة وتطريز", "Yarn and stitches", "crochet-fox"],
    ["textiles", "حقائب وأغطية", "Bags and throws", "ripple-blanket"],
    ["wood", "خشب وورق", "Wood and paper", "wooden-toy-train"],
    ["boxes", "علب هدايا", "Gift boxes", "wrapped-gift-box-pink"],
  ],
  items: [
    ["kids-surprise-box", "boxes", "علبة ألعاب خشبية للأطفال", "Box of wooden toys", 890, "حلقات ملوّنة وسيارة وفيل ومكعبات وأقلام في علبة بيضاء.", "Coloured rings, a car, an elephant, blocks and crayons in a white box."],
    ["wooden-stacking-rainbow", "wood", "قوس قزح خشبي", "Wooden rainbow", 420, "أقواس ملوّنة تُرصّ فوق بعضها.", "Coloured arches that stack inside each other."],
    ["embroidered-pouch", "textiles", "حقيبة صغيرة مطرّزة بالزهور", "Pouch with stitched flowers", 260, "قماش بيج بزهور ملوّنة وحبل للإغلاق.", "Beige cloth with coloured flowers and a drawstring."],
    ["mint-gift-box-trio", "boxes", "ثلاث علب خضراء بشريط ذهبي", "Three mint boxes, gold ribbon", 380, "ثلاثة مقاسات فوق بعضها.", "Three sizes, one on top of the other."],
    ["notebook-set", "wood", "ثلاثة دفاتر ملوّنة", "Three coloured notebooks", 340, "أخضر وأزرق وأصفر بغلاف مقوّى.", "Green, blue and yellow with hard covers."],
    ["granny-square-blanket", "textiles", "غطاء محبوك بالمربعات", "Crochet square throw", 1450, "مربعات ملوّنة على أرضية بيضاء.", "Coloured squares on a white ground."],
    ["wooden-photo-frame", "wood", "إطار صورة خشبي", "Wooden photo frame", 290, "خشب طبيعي ومسند خلفي.", "Natural wood with a stand at the back."],
    ["daisy-mini-tote", "textiles", "حقيبة قماش بزهرة أقحوان", "Daisy canvas tote", 320, "قماش كريمي وزهرة مطرّزة ومقبضان.", "Cream canvas, one stitched daisy and two handles."],
    ["candle-mug-box", "boxes", "علبة شمعة وكوب خزفي", "Candle and mug box", 740, "شمعة في وعاء زجاجي وكوب خزفي وزهور مجففة في علبة كرتون.", "A candle in a glass jar, a ceramic mug and dried flowers in a cardboard box.", { featured: true }],
    ["pillar-candles", "candles", "ثلاث شموع أسطوانية", "Three pillar candles", 310, "برتقالي محروق وكريمي وأخضر.", "Burnt orange, cream and green."],
    ["rose-clay-soap", "candles", "صابون وردي بأوراق الورد", "Pink rose petal soap", 95, "قطعة وردية فوقها أوراق ورد مجففة.", "A pink bar topped with dried rose petals."],
    ["candle-trio", "candles", "ثلاث شموع في علب ملوّنة", "Three candles in tins", 360, "وردي وأخضر وليلكي، ولكل علبة غطاء.", "Pink, green and lilac, each with a lid."],
    ["soy-jar-candle", "candles", "شمعة في وعاء كهرماني", "Amber jar candle", 240, "زجاج كهرماني وفتيل واحد.", "Amber glass and a single wick."],
    ["ceramic-candle-holders", "candles", "حاملا شموع من الفخار", "Two clay candle holders", 430, "مقاسان بلون الطين، مع شمعتين.", "Two sizes in clay red, with two candles."],
    ["olive-oil-soap", "candles", "صابون زيت الزيتون", "Olive oil soap", 85, "قطعة خضراء عليها نقش غصن زيتون.", "A green bar pressed with an olive branch."],
    ["wax-melts", "candles", "شمع معطّر على شكل زهور", "Flower wax melts", 150, "ست زهور كريمية في علبة شفافة.", "Six cream flowers in a clear tray."],
    ["charcoal-soap", "candles", "صابون الفحم", "Charcoal soap", 90, "قطعة سوداء بخطوط بيضاء.", "A black bar with white swirls."],
    ["orange-painted-plate", "ceramics", "طبق خزفي مرسوم بالبرتقال", "Orange branch plate", 390, "ثلاث برتقالات وأوراق خضراء على أرضية منقّطة.", "Three oranges and green leaves on a speckled ground."],
    ["speckled-mug", "ceramics", "كوب منقّط بحافة زرقاء", "Blue rim mug", 180, "خزف منقّط ومقبض عريض.", "Speckled clay with a wide handle."],
    ["heart-dish", "ceramics", "طبق صغير على شكل قلب", "Little heart dish", 160, "أحمر مرجاني بحافة ذهبية.", "Coral red with a gold rim."],
    ["blue-brush-teapot", "ceramics", "إبريق شاي بخطوط زرقاء", "Blue brush teapot", 620, "خزف أبيض ومقبض من الخيزران.", "White clay with a bamboo handle."],
    ["bud-vase", "ceramics", "مزهرية صغيرة منقّطة", "Dotted bud vase", 210, "عنق ضيق يكفي غصنًا واحدًا.", "A narrow neck for a single stem."],
    ["pink-glaze-bowls", "ceramics", "وعاءان خزفيان بلون وردي", "Two pink bowls", 340, "وردي لامع من الخارج ومنقّط من الداخل.", "Glossy pink outside, speckled inside."],
    ["incense-dish", "ceramics", "طبق للبخور", "Incense dish", 190, "خزف منقّط وحامل نحاسي للعود.", "Speckled clay with a brass holder for one stick."],
    ["painted-plate", "ceramics", "طبق خزفي بغصن أخضر", "Green branch plate", 350, "أوراق خضراء على أرضية منقّطة.", "Green leaves on a speckled ground."],
    ["crochet-flowers", "knitting", "باقة زهور محبوكة", "Crochet bouquet", 480, "دوّار الشمس وأقحوان وخزامى من الصوف.", "Sunflowers, daisies and lavender in yarn."],
    ["crochet-fox", "knitting", "ثعلب محبوك بوشاح", "Crochet fox", 390, "برتقالي وكريمي، ووشاح أخضر.", "Orange and cream, with a green scarf."],
    ["knit-cushion-lilac", "knitting", "وسادة ليلكية محبوكة", "Lilac knit cushion", 520, "غرز عريضة وأربع كرات من الصوف.", "Thick stitches and four pom-poms."],
    ["embroidered-lemon-hoop", "knitting", "تطريز ليمون في إطار", "Lemon hoop art", 330, "ليمونتان وأوراق خضراء في إطار خشبي.", "Two lemons and green leaves in a wooden hoop."],
    ["knit-tulips", "knitting", "زهور توليب محبوكة", "Crochet tulips", 350, "ثلاث زهور في أصيص أبيض.", "Three flowers in a white pot."],
    ["knit-coasters", "knitting", "قواعد أكواب محبوكة", "Crochet coasters", 170, "أربع قطع: كريمي وأصفر ووردي وأخضر.", "Four pieces: cream, yellow, pink and green."],
    ["wrapped-gift-box-pink", "boxes", "علبة وردية بشريط أبيض", "Pink box with a white bow", 220, "علبة مربّعة وشريط ساتان عريض.", "A square box with a wide satin ribbon.", { sold: 98 }],
    ["ripple-blanket", "textiles", "غطاء محبوك بالأمواج", "Crochet wave throw", 1380, "أزرق وأصفر وأبيض.", "Blue, yellow and white.", { sold: 96 }],
    ["wooden-toy-train", "wood", "قطار خشبي ملوّن", "Painted wooden train", 460, "قاطرة وثلاث عربات.", "An engine and three wagons.", { sold: 94 }],
    ["favour-boxes-set", "boxes", "ست علب بيضاء صغيرة", "Six little white boxes", 270, "كل علبة بشريط وردي.", "Each with a pink ribbon.", { sold: 92 }],
    ["wooden-serving-board", "wood", "لوح تقديم خشبي", "Wooden serving board", 410, "خشب داكن بمقبض وثقب للتعليق.", "Dark wood with a handle and a hole to hang it.", { sold: 90 }],
  ],
});
