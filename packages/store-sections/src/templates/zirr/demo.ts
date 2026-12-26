/**
 * Zirr's demo menswear shop and its own copy: shirts, polos and knitwear,
 * jackets, trousers, shoes, belts, wallets and watches. Every line names a
 * garment, its cloth or its cut; nothing promises a fitting or an exchange.
 * The copy never uses the theme's own name. Pictures:
 * `library-media/editions/zirr/`.
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "zirr";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "products.button": L("كل الملابس", "All clothes"),
    "outfit.heading": L("طقم كامل جاهز", "One full outfit"),
    "outfit.button": L("كل القطع", "All pieces"),
    "mat.heading": L("جلد وشامواه وصوف", "Leather, suede and wool"),
    "mat.button": L("كل الجاكيتات", "All jackets"),
    "denim.heading": L("بنطال بكل درجة", "Trousers in every shade"),
    "denim.button": L("كل البناطيل", "All trousers"),
    "denim.image_alt": L("ستة بناطيل جينز ملفوفة من الفاتح إلى الداكن", "Six rolled pairs of jeans, from light to dark"),
    "tape.heading": L("أحذية من جلد", "Shoes in leather"),
    "tape.button": L("كل الأحذية", "All shoes"),
    "tape.title": L("أحزمة ومحافظ وساعات", "Belts, wallets, watches"),
    "newsletter.image_alt": L("أربعة أزرار على كم سترة كحلية", "Four buttons on the sleeve of a navy jacket"),
  },
  { "denim.image": P("scene-denim-rolls"), "newsletter.image": P("scene-buttons") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("قمصان وبولو وجاكيتات وبناطيل وأحذية رجالية", "Men's shirts, polos, jackets, trousers and shoes")],
  hero: {
    title: L("قميص أنيق لكل يوم", "Sharp shirts, every day"),
    line: L("قطن أكسفورد وكتان وجينز، بألوان سادة وخطوط.", "Oxford cotton, linen and denim, plain or striped."),
    cta: L("تسوّق القمصان", "Shop shirts"),
    alt: L("قميص أزرق فاتح مفرود، وأزراره البيضاء في المنتصف", "A light blue shirt laid flat, white buttons down the middle"),
  },
  categories: { title: L("من القميص إلى الحذاء", "From shirt to shoe") },
  products: { primary: { title: L("قميص فوق قميص", "Shirt upon shirt") } },
  newsletter: { title: L("قطعة جديدة على الطاولة", "New on the table"), line: L("رسالة عند وصول قمصان وجاكيتات جديدة.", "A message when new shirts and jackets arrive.") },
  footer: { line: L("قمصان وبولو وجاكيتات وبناطيل وأحذية رجالية.", "Men's shirts, polos, jackets, trousers and shoes.") },
  about: {
    title: L("ملابس رجالية من الياقة إلى الحذاء", "Menswear, from collar to shoe"),
    line: L("قمصان وجاكيتات وبناطيل وأحذية تكمّل بعضها.", "Shirts, jackets, trousers and shoes that go together."),
    text: L(
      "نبيع القمصان والبولو والجاكيتات والبناطيل، ومعها الأحذية والأحزمة والمحافظ والساعات.\nلكل قطعة صفحة فيها خامتها وألوانها ومقاساتها وسعرها.",
      "We sell shirts, polos, jackets and trousers, with the shoes, belts, wallets and watches to match.\nEvery piece has a page with its fabric, colours, sizes and price.",
    ),
    alt: L("قميص كتان أزرق مطوي فوق قميص أبيض", "A blue linen shirt folded on top of a white one"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن مقاس أو عن طلبك.", "Ask us about a size or your order.") },
  faq: {
    line: L("المقاسات والخامات والطلب.", "Sizes, fabrics and ordering."),
    items: [
      { question: L("كيف أختار مقاسي؟", "How do I choose my size?"), answer: L("افرد قميصًا تلبسه وقِس عرضه وطول الكم، ثم قارنهما بمقاسات القطعة في صفحتها.", "Lay a shirt you already wear flat, measure its width and its sleeve, and compare them with the sizes on the product's page.") },
      { question: L("كيف أغسل قميص الكتان؟", "How do I wash a linen shirt?"), answer: L("اغسله بماء فاتر، ثم اكوِه وهو رطب قليلًا.", "In lukewarm water, then iron it while it is still slightly damp.") },
      ...ORDER_QUESTIONS,
    ],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("scene-shirt") }, story: P("scene-folded"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("زِرّ", "Zirr"),
  description: L("قمصان وبولو وجاكيتات وبناطيل وأحذية رجالية.", "Men's shirts, polos, jackets, trousers and shoes."),
  categories: [
    ["shirts", "قمصان", "Shirts", "scene-shirts"],
    ["polos", "بولو وتريكو", "Polos and knitwear", "scene-polos"],
    ["jackets", "جاكيتات", "Jackets", "scene-jackets"],
    ["trousers", "بناطيل", "Trousers", "scene-jeans-pile"],
    ["shoes", "أحذية", "Shoes", "scene-shoes"],
    ["accessories", "أحزمة وساعات", "Belts and watches", "scene-belts"],
  ],
  // The first eight are the pile; the first of a category lies in the outfit.
  items: [
    ["pink-oxford-shirt", "shirts", "قميص أكسفورد وردي", "Pink oxford shirt", 760, "قطن أكسفورد وياقة بأزرار.", "Cotton oxford with a button-down collar."],
    ["denim-shirt", "shirts", "قميص جينز أزرق", "Blue denim shirt", 890, "جينز قطن بجيبين أماميين.", "Cotton denim with two chest pockets."],
    ["check-shirt", "shirts", "قميص كاروهات كحلي", "Navy check shirt", 780, "مربعات صغيرة كحلية وبيضاء.", "Small navy and white checks."],
    ["olive-linen-shirt", "shirts", "قميص كتان زيتي", "Olive linen shirt", 860, "كتان خفيف بلون زيتي.", "Light linen in olive."],
    ["striped-shirt", "shirts", "قميص مخطط أزرق", "Blue striped shirt", 790, "خطوط طولية زرقاء وبيضاء.", "Blue and white vertical stripes."],
    ["corduroy-overshirt", "shirts", "قميص قطيفة بني", "Tobacco corduroy shirt", 1150, "قطيفة مضلّعة بجيبين.", "Ribbed corduroy with two pockets."],
    ["white-dress-shirt", "shirts", "قميص رسمي أبيض", "White dress shirt", 820, "قطن أبيض سادة بياقة كلاسيكية.", "Plain white cotton with a classic collar."],
    ["burgundy-tipped-polo", "polos", "بولو عنابي بحافة بيضاء", "Burgundy tipped polo", 640, "قطن بيكيه وخطان أبيضان على الياقة والكم.", "Cotton pique with two white lines on the collar and sleeves.", { sold: 66 }],
    ["white-oxford-shirt", "shirts", "قميص أكسفورد أبيض", "White oxford shirt", 720, "قطن أكسفورد وياقة بأزرار.", "Oxford cotton with a button-down collar.", { sold: 61 }],
    ["ecru-denim-shirt", "shirts", "قميص جينز كريمي", "Ecru denim shirt", 870, "جينز قطن كريمي وجيبان أماميان.", "Ecru cotton denim with two front pockets."],
    ["camel-zip-cardigan", "polos", "كارديجان جملي بسحّاب", "Camel zip cardigan", 1250, "تريكو سميك وسحّاب بطوله وجيبان.", "Chunky knit with a full zip and two pockets."],
    ["navy-striped-shirt", "shirts", "قميص بخطوط رفيعة", "Fine-stripe shirt", 740, "خطوط كحلية رفيعة على أبيض.", "Fine navy stripes on white."],
    ["teal-polo-shirt", "polos", "بولو أزرق مخضرّ", "Teal polo", 590, "قطن بيكيه وثلاثة أزرار.", "Cotton pique with three buttons."],
    ["olive-knit-polo", "polos", "بولو تريكو زيتي", "Olive knit polo", 840, "تريكو مضلّع وثلاثة أزرار.", "Ribbed knit with three buttons.", { sold: 58 }],
    ["navy-pique-polo", "polos", "بولو كحلي", "Navy polo", 590, "قطن بيكيه وياقة تريكو.", "Cotton pique with a knit collar.", { sold: 72 }],

    ["light-blue-linen-shirt", "shirts", "قميص كتان سماوي", "Sky linen shirt", 850, "كتان خفيف بلون سماوي.", "Light linen in sky blue.", { featured: true, sold: 75 }],
    ["black-overshirt", "shirts", "قميص خارجي أسود", "Black overshirt", 1090, "قطن سميك وجيبان أماميان.", "Heavy cotton with two front pockets."],
    ["grey-crew-sweater", "polos", "بلوفر رمادي", "Grey crew sweater", 920, "تريكو رمادي بياقة مستديرة.", "Grey knit with a round neck."],
    ["forest-turtleneck", "polos", "بلوفر أخضر بياقة عالية", "Green roll neck", 990, "تريكو مضلّع أخضر داكن.", "Ribbed knit in dark green."],
    ["cream-cable-sweater", "polos", "بلوفر كريمي بضفائر", "Cream cable sweater", 1150, "تريكو سميك بنقشة ضفائر.", "Chunky knit in a cable pattern."],
    ["beige-quarter-zip-sweater", "polos", "بلوفر بيج بسحّاب", "Beige quarter-zip", 980, "تريكو بسحّاب قصير عند الياقة.", "Knitwear with a short zip at the collar."],

    ["navy-bomber-jacket", "jackets", "جاكيت بومبر كحلي", "Navy bomber", 1850, "قماش خفيف وسحّاب معدني.", "Light cloth with a metal zip.", { sold: 54 }],
    ["tan-suede-jacket", "jackets", "جاكيت شامواه", "Tan suede jacket", 3900, "شامواه بني فاتح وجيبان بأزرار.", "Tan suede with two buttoned pockets."],
    ["charcoal-overcoat", "jackets", "معطف رمادي داكن", "Charcoal overcoat", 4950, "صوف رمادي داكن بطول الركبة.", "Dark grey wool, cut to the knee."],
    ["forest-puffer-jacket", "jackets", "جاكيت مبطّن أخضر", "Green puffer jacket", 2650, "حشو خفيف وياقة عالية وجيبان.", "Light padding, a high collar and two pockets."],
    ["black-leather-jacket", "jackets", "جاكيت جلد أسود", "Black leather jacket", 4600, "جلد أسود وسحّابات معدنية.", "Black leather with metal zips."],
    ["olive-field-jacket", "jackets", "جاكيت زيتي بأربعة جيوب", "Olive field jacket", 2100, "قطن سميك وأربعة جيوب.", "Heavy cotton with four pockets."],

    ["blue-jeans", "trousers", "جينز أزرق مستقيم", "Straight blue jeans", 890, "قصّة مستقيمة وخمسة جيوب.", "A straight cut with five pockets."],
    ["light-jeans", "trousers", "جينز فاتح", "Light wash jeans", 890, "قطن جينز بغسلة فاتحة.", "Cotton denim in a light wash."],
    ["stone-chino-trousers", "trousers", "بنطال تشينو بيج", "Stone chinos", 820, "قطن تشينو بلون بيج.", "Cotton chino in stone."],
    ["charcoal-tailored-trousers", "trousers", "بنطال رمادي داكن", "Charcoal trousers", 1150, "قماش رسمي بكيّة أمامية.", "Formal cloth with a front crease.", { sold: 51 }],
    ["olive-cargo-trousers", "trousers", "بنطال كارجو زيتي", "Olive cargo trousers", 940, "قطن سميك وجيبان جانبيان.", "Heavy cotton with side pockets."],
    ["navy-suit-trousers", "trousers", "بنطال رسمي كحلي", "Navy suit trousers", 1190, "قماش كحلي بكيّة أمامية.", "Navy cloth with a front crease."],
    ["black-jeans", "trousers", "جينز أسود", "Black jeans", 890, "قطن جينز أسود بقصّة ضيقة.", "Black cotton denim, cut slim."],
    ["black-cargo-trousers", "trousers", "بنطال كارجو أسود", "Black cargo trousers", 940, "قطن أسود وجيوب جانبية.", "Black cotton with side pockets."],
    ["grey-joggers", "trousers", "بنطال قطن رمادي", "Grey joggers", 650, "قطن رمادي برباط وأساور.", "Grey cotton with a drawstring and cuffs."],

    ["brown-brogues", "shoes", "حذاء بروج بني", "Brown brogues", 2350, "جلد بني بنقوش مثقّبة.", "Brown leather with punched patterns.", { sold: 47 }],
    ["black-oxford-shoes", "shoes", "حذاء أكسفورد أسود", "Black oxfords", 2250, "جلد أسود لامع ورباط.", "Polished black leather with laces."],
    ["burgundy-oxford-shoes", "shoes", "حذاء أكسفورد عنابي", "Burgundy oxfords", 2350, "جلد عنابي لامع ورباط.", "Polished burgundy leather with laces."],
    ["brown-chelsea-boots", "shoes", "بوت شامواه بني", "Brown Chelsea boots", 2490, "شامواه بني وجوانب مطاطية.", "Brown suede with elastic sides."],
    ["dark-brown-lace-up-boots", "shoes", "بوت جلد برباط", "Lace-up leather boots", 2790, "جلد بني داكن ونعل سميك.", "Dark brown leather on a thick sole."],
    ["navy-suede-loafers", "shoes", "لوفر شامواه كحلي", "Navy suede loafers", 1750, "شامواه كحلي بلا رباط.", "Navy suede, no laces."],
    ["white-leather-sneakers-men", "shoes", "حذاء رياضي جلد أبيض", "White leather sneakers", 1450, "جلد أبيض ونعل مطاطي.", "White leather on a rubber sole."],
    ["tan-desert-boots", "shoes", "بوت شامواه بيج", "Tan desert boots", 1890, "شامواه بيج ورباط قصير.", "Tan suede with short laces."],
    ["brown-penny-loafers", "shoes", "لوفر جلد بني", "Brown penny loafers", 1980, "جلد بني بلا رباط.", "Brown leather, no laces."],
    ["black-tassel-loafers", "shoes", "لوفر أسود بشرّابة", "Black tassel loafers", 2050, "جلد أسود وشرّابتان.", "Black leather with tassels."],

    ["brown-leather-belt", "accessories", "حزام جلد بني", "Brown leather belt", 480, "جلد بني وإبزيم نحاسي اللون.", "Brown leather with a brass-coloured buckle.", { sold: 49 }],
    ["brown-leather-chronograph", "accessories", "ساعة بسوار جلد", "Leather strap watch", 2900, "مينا كريمية وسوار جلد بني.", "A cream dial on a brown leather strap."],
    ["silk-ties", "accessories", "ثلاث ربطات عنق حرير", "Three silk ties", 690, "حرير سادة: كحلي وعنابي وأخضر.", "Plain silk in navy, burgundy and green."],
    ["tan-braided-belt", "accessories", "حزام مجدول", "Braided belt", 520, "جلد مجدول بلون عسلي.", "Braided leather in tan."],
    ["reversible-black-brown-belt", "accessories", "حزام بوجهين", "Two-sided belt", 590, "وجه أسود ووجه بني وإبزيم يدور.", "Black on one side, brown on the other, with a turning buckle."],
    ["brown-bifold-wallet", "accessories", "محفظة جلد بنية", "Brown wallet", 560, "جلد بني وجيوب للبطاقات.", "Brown leather with card pockets."],
    ["navy-dial-steel-watch", "accessories", "ساعة بمينا كحلية", "Navy dial watch", 3200, "مينا كحلية وسوار معدني.", "A navy dial on a steel bracelet."],
    ["black-leather-belt", "accessories", "حزام جلد أسود", "Black leather belt", 480, "جلد أسود وإبزيم فضي اللون.", "Black leather with a silver-coloured buckle."],
    ["black-card-holder", "accessories", "حافظة بطاقات سوداء", "Black card holder", 340, "جلد أسود وأربعة جيوب.", "Black leather with four pockets."],
  ],
});
