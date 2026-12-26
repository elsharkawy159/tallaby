/**
 * Mazag's demo coffee bar and its own copy: coffee drinks, pastries, beans,
 * ground coffee and quick coffee. Every line is about the coffee; nothing
 * promises roasting days, opening hours, delivery or an offer. Pictures:
 * `library-media/editions/mazag/` (`docs/systems/flagship-photos.md`).
 */
import { L } from "../../designs/_kit";
import { flagshipDemo, ORDER_QUESTIONS, ownCopy } from "../_flagship";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";

export const KEY = "mazag";
const P = (slug: string) => editionPhoto(KEY, slug);

export const OWN = ownCopy(
  {
    "hero.heading_end": L("فوق الثلج", "over ice"),
    "case.heading": L("مخبوزات بالزبدة", "Buttery pastries"),
    "case.button": L("كل المنتجات", "All products"),
    "products.image_alt": L("قهوة مقطّرة في إبريق زجاجي", "Filter coffee dripping into a glass jug"),
    "beans.heading": L("بن فاتح وداكن", "Beans, light to dark"),
    "beans.button": L("كل المنتجات", "All products"),
    "bar.heading": L("إسبريسو من الماكينة", "Straight from the machine"),
    "bar.button": L("كل المشروبات", "All drinks"),
    "bar.image_alt": L("ماكينة إسبريسو على منضدة من البلاط الأزرق", "An espresso machine on a blue tiled counter"),
  },
  { "products.image": P("scene-pour"), "bar.image": P("scene-bar") },
);

export const CONTENT: LookDefaults = {
  announcement: [L("قهوة ومخبوزات وبن حبوب ومطحون", "Coffee, pastries, beans and ground coffee")],
  hero: {
    title: L("قهوة", "Coffee"),
    line: L("إسبريسو وحليب بارد وثلج في كوب طويل.", "Espresso, cold milk and ice in a tall glass."),
    cta: L("اطلب قهوتك", "Order your coffee"),
    alt: L("كوب لاتيه مثلّج طويل", "A tall glass of iced latte"),
  },
  categories: { title: L("ما قهوتك اليوم؟", "What's your coffee today?") },
  products: { primary: { title: L("طلب جديد", "New order") } },
  newsletter: { title: L("بن جديد على الرف", "New beans on the shelf"), line: L("رسالة عند وصول صنف جديد.", "A message when a new coffee arrives.") },
  footer: { line: L("قهوة ومخبوزات وبن حبوب ومطحون.", "Coffee, pastries, beans and ground coffee.") },
  about: {
    title: L("منضدة زرقاء وقهوة", "A blue counter and good coffee"),
    line: L("مشروبات ومخبوزات وبن في مكان واحد.", "Drinks, pastries and beans in one place."),
    text: L("نقدّم الإسبريسو والقهوة التركية واللاتيه المثلّج، ومعها مخبوزات بالزبدة.\nوعلى الرف بن حبوب ومطحون بدرجات تحميص مختلفة، وتجد وصف كل نوع في صفحته.", "We make espresso, Turkish coffee and iced latte, with buttery pastries beside them.\nOn the shelf are beans and ground coffee in different roasts, each described on its own page."),
    alt: L("ماكينة إسبريسو على منضدة من البلاط الأزرق", "An espresso machine on a blue tiled counter"),
  },
  contact: { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن نوع بن أو عن طلبك.", "Ask us about a coffee or your order.") },
  faq: {
    line: L("البن والطحن والطلب.", "Beans, grinds and ordering."),
    items: [{ question: L("كيف أعرف إن كان البن حبوبًا أم مطحونًا؟", "How do I know if a coffee is whole or ground?"), answer: L("تجد ذلك في وصف كل نوع في صفحته.", "Each coffee's page says it in the description.") }, ...ORDER_QUESTIONS],
  },
  custom: OWN.custom,
  photos: { hero: { wide: P("cut-hero") }, story: P("scene-bar"), custom: OWN.photos },
};

export const DEMO = flagshipDemo({
  key: KEY,
  name: L("مزاج", "Mazag"),
  description: L("قهوة ومخبوزات وبن حبوب ومطحون.", "Coffee, pastries, beans and ground coffee."),
  categories: [
    ["drinks", "مشروبات القهوة", "Coffee drinks", "cappuccino"],
    ["pastries", "مخبوزات", "Pastries", "butter-croissant"],
    ["beans", "بن حبوب", "Whole beans", "ethiopian-single-origin"],
    ["ground", "بن مطحون", "Ground coffee", "turkish-coffee-medium"],
    ["quick", "قهوة سريعة", "Quick coffee", "instant-coffee-jar"],
  ],
  items: [
    ["cappuccino", "drinks", "كابتشينو", "Cappuccino", 75, "إسبريسو وحليب مبخّر ورغوة ناعمة.", "Espresso, steamed milk and a soft foam.", { sold: 90 }],
    ["iced-latte", "drinks", "لاتيه مثلّج", "Iced latte", 85, "إسبريسو وحليب بارد وثلج.", "Espresso, cold milk and ice.", { featured: true, sold: 96 }],
    ["espresso", "drinks", "إسبريسو", "Espresso", 50, "جرعة إسبريسو بطبقة كريما.", "A shot of espresso with its crema."],
    ["butter-croissant", "pastries", "كرواسون بالزبدة", "Butter croissant", 60, "طبقات رقيقة من عجين الزبدة.", "Thin layers of buttery dough.", { sold: 84 }],
    ["cheesecake-slice", "pastries", "تشيز كيك مخبوز", "Baked cheesecake", 110, "شريحة تشيز كيك على قاعدة بسكويت.", "A slice of cheesecake on a biscuit base."],
    ["ethiopian-single-origin", "beans", "بن إثيوبي", "Ethiopian beans", 380, "حبوب من مصدر واحد، تحميص فاتح، 250 جم.", "Single-origin whole beans, light roast, 250 g."],
    ["espresso-blend-beans", "beans", "خلطة إسبريسو", "Espresso blend", 290, "حبوب تحميص داكن، 250 جم.", "Dark roast whole beans, 250 g.", { sold: 72 }],
    ["drip-coffee-bags", "quick", "أكياس قهوة مقطّرة", "Drip coffee bags", 150, "خمسة أكياس، كل كيس لكوب واحد.", "Five bags, one cup each."],
    ["turkish-coffee", "drinks", "قهوة تركية", "Turkish coffee", 45, "بن ناعم يُطهى مع الماء ويُقدَّم بوجهه.", "Finely ground coffee cooked with water, served with its foam."],
    ["cinnamon-roll", "pastries", "لفائف القرفة", "Cinnamon roll", 85, "عجين طري وقرفة وطبقة سكر.", "Soft dough, cinnamon and icing."],
    ["almond-cookie", "pastries", "كوكيز باللوز", "Almond cookies", 45, "قطعتان من الكوكيز بشرائح اللوز.", "Two cookies with sliced almonds."],
    ["french-coffee-blend", "beans", "خلطة فرنسية", "French blend", 260, "حبوب تحميص متوسط إلى داكن، 250 جم.", "Medium-dark whole beans, 250 g."],
    ["brazilian-beans", "beans", "بن برازيلي", "Brazilian beans", 270, "حبوب تحميص متوسط، 250 جم.", "Medium roast whole beans, 250 g."],
    ["turkish-coffee-medium", "ground", "بن تركي سادة", "Plain Turkish coffee", 165, "طحن ناعم، تحميص متوسط، 250 جم.", "Fine grind, medium roast, 250 g."],
    ["turkish-coffee-cardamom", "ground", "بن تركي بالحبهان", "Turkish coffee with cardamom", 180, "طحن ناعم مع حبهان، 250 جم.", "Fine grind with cardamom, 250 g."],
    ["hazelnut-flavoured-coffee", "ground", "بن بالبندق", "Hazelnut coffee", 195, "بن مطحون بنكهة البندق، 250 جم.", "Hazelnut flavoured ground coffee, 250 g."],
    ["arabic-coffee-light", "ground", "قهوة عربية", "Arabic coffee", 210, "بن فاتح مطحون مع هيل، 250 جم.", "Light roast ground with cardamom, 250 g."],
    ["instant-coffee-jar", "quick", "قهوة سريعة التحضير", "Instant coffee", 220, "حبيبات قهوة في برطمان زجاجي، 100 جم.", "Coffee granules in a glass jar, 100 g."],
  ],
});
