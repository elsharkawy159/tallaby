import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const photo = (file: string) => editionPhoto("flowers-bouquets", file);
export const name = L("ياسمين", "Yasmin");
export const description = L("باقات ورد وعلب وزهور في مزهريات وهدايا.", "Bouquets, rose boxes, flowers in vases and gifts.");

type Flower = [slug: string, category: string, ar: string, en: string, price: number, descriptionAr: string, descriptionEn: string];
const rows: Flower[] = [
  ["blush-peony-bouquet", "bouquets", "باقة فاوانيا وردية", "Blush peony bouquet", 1450, "أزهار فاوانيا وردية كبيرة يحيط بها ورق عاجي مطوي.", "Large pink peonies framed by folded ivory paper."],
  ["white-lily-vase", "vases", "زنبق أبيض في مزهرية", "White lilies in a vase", 920, "زنابق بيضاء وأوراق خضراء طويلة في مزهرية شفافة.", "White lilies and long green leaves in a clear vase."],
  ["round-rose-box", "boxes", "علبة ورد وردي مستديرة", "Round pink rose box", 1150, "ورود وردية متقاربة في علبة أسطوانية بلون وردي فاتح.", "Pink roses nestled together in a blush cylinder."],
  ["red-rose-bouquet", "bouquets", "باقة ورد أحمر", "Red rose bouquet", 980, "ورود حمراء في غلاف أسود مع شريط عنابي حول السيقان.", "Red roses in black paper with a burgundy ribbon around the stems."],
  ["mixed-spring-bouquet", "bouquets", "باقة زهور ربيعية", "Spring flower bouquet", 860, "مزيج من الزهور الوردية والبيضاء مع أوراق خضراء وغلاف ورقي بني.", "Pink and white flowers with greenery in a brown paper wrap."],
  ["pink-tulip-vase", "vases", "توليب وردي في مزهرية", "Pink tulips in a vase", 1050, "توليب وردي بسيقان طويلة في مزهرية زجاجية مستديرة.", "Long-stemmed pink tulips in a rounded glass vase."],
  ["heart-rose-box", "boxes", "ورد أحمر في علبة قلب", "Heart box of red roses", 1350, "ورود حمراء متراصّة في علبة بيضاء على شكل قلب.", "Closely set red roses in a white heart-shaped box."],
  ["preserved-rose-dome", "gifts", "وردة محفوظة تحت قبة زجاجية", "Preserved rose under glass", 1250, "وردة حمراء منفردة تحت قبة شفافة بقاعدة خشبية.", "A single red rose under a clear dome on a wooden base."],
  ["sunflower-jar", "vases", "دوّار الشمس في إناء زجاجي", "Sunflowers in a glass jar", 640, "زهور دوّار الشمس الصفراء بسيقان ظاهرة داخل الزجاج.", "Yellow sunflowers with their stems visible through the glass."],
  ["acrylic-flower-box", "boxes", "زهور بيضاء في علبة شفافة", "White flowers in a clear box", 950, "زهور بيضاء وأغصان صغيرة في علبة شفافة مربّعة.", "White blooms and delicate sprigs in a clear square box."],
  ["dried-flower-bouquet", "gifts", "باقة زهور مجففة", "Dried flower bouquet", 570, "سنابل وأعشاب مجففة بدرجات القمح داخل غلاف ورقي بني.", "Wheat-toned seed heads and dried grasses wrapped in brown paper."],
  ["roses-chocolate-basket", "gifts", "سلة ورد مع شوكولاتة", "Rose basket with chocolates", 1180, "سلة منسوجة فيها ورود وردية وبجانبها علبة شوكولاتة.", "Pink roses in a woven basket with a box of chocolates alongside."],
];

const catalogue = demoStore({
  name, description,
  categories: [
    ["bouquets", "باقات الورد", "Bouquets", photo("scene-tile-1")],
    ["boxes", "علب الورد", "Rose boxes", photo("scene-tile-2")],
    ["vases", "زهور في مزهريات", "Flowers in vases", photo("scene-tile-3")],
    ["gifts", "هدايا الورد", "Flower gifts", photo("scene-tile-4")],
  ],
  products: rows.map(([slug, category, ar, en, price, descriptionAr, descriptionEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { sold90: 0, isFeatured: category === "bouquets", description: L(descriptionAr, descriptionEn) },
  ]),
});

export const demo = { ...catalogue, products: catalogue.products.map(product => ({ ...product, rating: null })) };
