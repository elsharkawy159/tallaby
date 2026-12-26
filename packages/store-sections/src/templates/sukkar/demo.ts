/**
 * Sukkar's demo patisserie and its own copy: cakes, cupcakes and slices,
 * chocolate, cookies, macarons and gifts, pastries. Every line names what is
 * on the stand; nothing promises made-to-order cakes, delivery or an offer.
 * Pictures: `library-media/editions/sukkar/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "sukkar";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "cases.heading": L("كريمة وكرزة", "Cream and a cherry"),
    "cases.button": L("كل المنتجات", "All products"),
    "cases.image_alt": L("كب كيك بكريمة وردية وكرزة", "A cupcake with pink cream and a cherry"),
    "box.heading": L("املأ العلبة", "Fill the box"),
    "box.button": L("كل المنتجات", "All products"),
    "tiers.heading": L("طابق فوق طابق", "Tier upon tier"),
    "tiers.button": L("كل المنتجات", "All products"),
    "tiers.image_alt": L("حامل بثلاثة طوابق عليه ماكرون وكب كيك", "A three-tier stand of macarons and cupcakes"),
    "newsletter.image_alt": L("ترافل وقطع شوكولاتة", "Truffles and pieces of chocolate"),
  },
  { "hero.falling": P("cut-cherries"), "cases.image": P("cut-cupcake"), "tiers.image": P("scene-stand"), "tiers.topper": P("cut-cherries"), "newsletter.image": P("scene-truffles") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("كيك وكب كيك وشوكولاتة وماكرون ومخبوزات", "Cakes, cupcakes, chocolate, macarons and pastries")],
  hero: {
    title: L("كرزة فوق الكيكة", "Cherry on top"),
    line: L("كيك بالكريمة، وكب كيك، وشوكولاتة، وماكرون.", "Cream cakes, cupcakes, chocolate and macarons."),
    cta: L("اختر كيكتك", "Choose your cake"),
    alt: L("كيكة وردية بثلاثة طوابق وكرز", "A three-tier pink cake with cherries"),
  },
  categories: { title: L("كيك أم شوكولاتة؟", "Cake or chocolate?") },
  products: { primary: { title: L("كيك في الواجهة", "Cakes in the window") } },
  newsletter: { title: L("نكهة جديدة في الواجهة", "A new flavour in the window"), line: L("رسالة عند إضافة صنف جديد.", "A message when something new is added.") },
  footer: { line: L("كيك وكب كيك وشوكولاتة وماكرون ومخبوزات.", "Cakes, cupcakes, chocolate, macarons and pastries.") },
  about: {
    title: L("كيك وشوكولاتة وماكرون", "Cakes, chocolate and macarons"),
    line: L("واجهة واحدة لكل ما هو حلو.", "One window for everything sweet."),
    text: L("في الواجهة كيك بالكريمة والشوكولاتة، وكب كيك، وعلب ترافل وماكرون.\nوبجانبها كوكيز وبراونيز ومخبوزات بالزبدة، وتجد وصف كل صنف في صفحته.", "In the window are cream and chocolate cakes, cupcakes, and boxes of truffles and macarons.\nBeside them are cookies, brownies and buttery pastries, each described on its own page."),
    alt: L("كيكة شوكولاتة وأدوات تزيين بالكريمة", "A chocolate cake and piping bags of cream"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن كيكة أو عن طلبك.", "Ask us about a cake or your order.") },
  faq: {
    line: L("الكيك والمكونات والطلب.", "Cakes, ingredients and ordering."),
    items: [{ question: L("أين أجد وصف كل صنف؟", "Where can I read about each item?"), answer: L("في صفحة كل منتج، ويمكنك أن تسألنا عن المكونات من صفحة التواصل.", "On its product page, and you can ask us about ingredients on the contact page.") }, ...ORDER_QUESTIONS],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-story"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("سكّر", "Sukkar"),
  description: L("كيك وكب كيك وشوكولاتة وماكرون ومخبوزات.", "Cakes, cupcakes, chocolate, macarons and pastries."),
  categories: [
    ["cakes", "كيك", "Cakes", "blush-birthday-cake"],
    ["cupcakes", "كب كيك وقطع", "Cupcakes and slices", "vanilla-cupcakes"],
    ["chocolate", "شوكولاتة", "Chocolate", "truffles-box"],
    ["cookies", "كوكيز وبراونيز", "Cookies and brownies", "chocolate-chip-cookies"],
    ["gifts", "ماكرون وهدايا", "Macarons and gifts", "macarons-set"],
    ["pastries", "مخبوزات", "Pastries", "butter-croissants"],
  ],
  items: [
    ["blush-birthday-cake", "cakes", "كيكة وردية بطابقين", "Two-tier pink cake", 950, "طابقان بكريمة وردية وزهور للتزيين.", "Two tiers of pink cream, decorated with flowers."],
    ["petit-four-mix", "gifts", "بيتي فور مشكّل", "Petits fours box", 340, "علبة من قطع البيتي فور بالمربى والشوكولاتة.", "A box of petits fours with jam and chocolate.", { sold: 60 }],
    ["chocolate-cupcakes", "cupcakes", "كب كيك شوكولاتة", "Chocolate cupcakes", 180, "أربع قطع بكريمة الشوكولاتة.", "Four cupcakes with chocolate cream."],
    ["truffles-box", "chocolate", "علبة ترافل", "Truffles box", 420, "ست عشرة حبة ترافل مغطاة بالكاكاو.", "Sixteen truffles dusted with cocoa.", { sold: 95 }],
    ["chocolate-chip-cookies", "cookies", "كوكيز بالشوكولاتة", "Chocolate chip cookies", 140, "خمس قطع بقطع شوكولاتة كبيرة.", "Five cookies with big chocolate chunks."],
    ["cherry-tier-cake", "cakes", "كيكة الكرز", "Cherry cake", 1450, "ثلاثة طوابق بكريمة وردية وصوص كرز.", "Three tiers of pink cream with cherry sauce.", { featured: true }],
    ["red-velvet-cake", "cakes", "كيكة ريد فيلفت", "Red velvet cake", 620, "طبقات حمراء وكريمة جبن.", "Red layers with cream cheese icing.", { featured: true }],
    ["chocolate-fudge-cake", "cakes", "كيكة فادج", "Fudge cake", 580, "كيكة شوكولاتة بطبقة فادج لامعة.", "Chocolate cake under a glossy layer of fudge.", { featured: true }],
    ["macarons-set", "gifts", "علبة ماكرون", "Macarons box", 360, "اثنتا عشرة قطعة بألوان مختلفة.", "Twelve macarons in different colours.", { featured: true, sold: 90 }],
    ["vanilla-cupcakes", "cupcakes", "كب كيك فانيليا", "Vanilla cupcakes", 170, "أربع قطع بكريمة الفانيليا.", "Four cupcakes with vanilla cream.", { featured: true }],
    ["molten-lava-cake", "cupcakes", "كيكة الشوكولاتة السائلة", "Molten lava cake", 120, "كيكة صغيرة بقلب من الشوكولاتة السائلة.", "A small cake with a melted chocolate centre."],
    ["cheesecake-slice", "cupcakes", "قطعة تشيز كيك", "Cheesecake slice", 110, "تشيز كيك مخبوز على قاعدة بسكويت.", "Baked cheesecake on a biscuit base."],
    ["chocolate-dates", "chocolate", "تمر بالشوكولاتة", "Chocolate dates", 260, "تمر مغطى بالشوكولاتة والفستق.", "Dates covered in chocolate and pistachio.", { sold: 88 }],
    ["dark-chocolate-bar", "chocolate", "لوح شوكولاتة داكنة", "Dark chocolate bar", 95, "لوح شوكولاتة داكنة مقسّم إلى مربعات.", "A dark chocolate bar in squares.", { sold: 86 }],
    ["stuffed-dates-almond", "chocolate", "تمر محشو باللوز", "Almond-stuffed dates", 280, "علبة تمر محشو بحبات لوز كاملة.", "A box of dates stuffed with whole almonds."],
    ["fudge-brownies", "cookies", "براونيز", "Fudge brownies", 160, "ست قطع براونيز بسطح لامع.", "Six brownies with a shiny top.", { sold: 84 }],
    ["almond-cookie", "cookies", "كوكيز باللوز", "Almond cookies", 90, "قطعتان من الكوكيز بشرائح اللوز.", "Two cookies with sliced almonds."],
    ["candy-jar-favours", "gifts", "برطمانات حلوى", "Candy jars", 220, "أربعة برطمانات من الحلوى والمارشميلو.", "Four jars of sweets and marshmallows.", { sold: 82 }],
    ["roses-chocolate-basket", "gifts", "ورد وشوكولاتة", "Roses and chocolates", 780, "سلة ورد وردي وعلبة شوكولاتة.", "A basket of pink roses and a box of chocolates.", { sold: 80 }],
    ["cinnamon-roll", "pastries", "لفائف القرفة", "Cinnamon roll", 85, "عجين طري وقرفة وطبقة سكر.", "Soft dough, cinnamon and icing."],
    ["ghorayeba-biscuits", "pastries", "غريبة بالفستق", "Pistachio ghorayeba", 150, "بسكويت بالسمن وحبة فستق.", "Butter biscuits, each with a pistachio.", { sold: 78 }],
    ["pain-au-chocolat", "pastries", "كرواسون بالشوكولاتة", "Pain au chocolat", 75, "طبقات من عجين الزبدة وأصابع شوكولاتة.", "Buttery layers around sticks of chocolate."],
    ["eid-kahk-sugar", "pastries", "كحك بالسكر", "Sugar kahk", 190, "كحك مرشوش بالسكر الناعم.", "Kahk biscuits dusted with icing sugar."],
    ["butter-croissants", "pastries", "كرواسون بالزبدة", "Butter croissants", 130, "أربع قطع من عجين الزبدة المورّق.", "Four croissants of flaky, buttery dough."],
  ],
});
