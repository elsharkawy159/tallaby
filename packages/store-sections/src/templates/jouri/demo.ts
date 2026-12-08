import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

/** Photos from Pexels (owner request, 2026-12-08), in library-media `editions/womens-boutique/`. */
export const photo = (slug: string) => editionPhoto("womens-boutique", slug);
export const name = L("جوري", "Jouri");
export const description = L("عبايات وأطقم وجينز وملابس بيتي نسائية.", "Women's abayas, sets, jeans and home wear.");

const sizes = ["S", "M", "L", "XL"].map(size => L(size, size));
const waists = ["30", "32", "34", "36", "38"].map(size => L(size, size));
type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
const pieces: Piece[] = [
  ["black-batwing-abaya", "abayas", "عباية سوداء بأكمام واسعة", "Black batwing abaya", 1650, "عباية سوداء بأكمام واسعة وخصر مطاطي وتطريز مفرّغ عند الحافة.", "A black abaya with wide sleeves, an elastic waist and cut-work at the hem."],
  ["white-double-breasted-blazer", "sets", "بليزر أبيض بصفّين من الأزرار", "White double-breasted blazer", 1450, "بليزر أبيض بياقة شال وصفّين من الأزرار.", "A white blazer with a shawl collar and two rows of buttons."],
  ["light-wash-jeans-stack", "jeans", "بنطال جينز فاتح", "Light wash jeans", 1250, "بنطال جينز أزرق فاتح بخمسة جيوب.", "Light blue five-pocket jeans."],
  ["floral-satin-pajama-set", "home-wear", "بيجامة ساتان بشورت مشجّر", "Floral satin pajama set", 1150, "بلوزة ساتان بحمّالات وشورت ساتان بنقشة ورود.", "A satin cami top with floral satin shorts."],
  ["white-embroidered-galabeya", "abayas", "جلابية بيضاء مطرّزة", "White embroidered galabeya", 2250, "جلابية بيضاء بأكمام طويلة وتطريز ذهبي بالخرز وحافة بشراشيب.", "A white long-sleeved galabeya with gold bead embroidery and a fringed hem."],
  ["cream-blazer-with-bag", "sets", "بليزر كريمي بأربعة أزرار", "Cream four-button blazer", 1350, "بليزر كريمي بأربعة أزرار وجيبين أماميين.", "A cream blazer with four buttons and two front pockets."],
  ["belted-denim-jeans", "jeans", "بنطال جينز بحزام", "Belted jeans", 1350, "بنطال جينز أزرق متوسط بحزام جلد أسود.", "Mid-blue jeans with a black leather belt."],
  ["pink-satin-slip-nightgown", "home-wear", "قميص نوم ساتان وردي", "Pink satin nightgown", 950, "قميص نوم من الساتان الوردي بحمّالات رفيعة.", "A pink satin nightgown with thin straps."],
  ["red-embroidered-kaftan", "abayas", "قفطان ساتان أحمر مطرّز", "Red embroidered satin kaftan", 2550, "قفطان طويل من الساتان بياقة مرتفعة وتطريز ورود ذهبية.", "A long satin kaftan with a high collar and gold floral embroidery."],
  ["houndstooth-blazer-leather-trousers-set", "sets", "طقم بليزر مربعات وبنطال جلد", "Houndstooth blazer and trousers set", 2200, "بليزر بنقشة مربعات صغيرة مع بلوزة تريكو وبنطال من الجلد.", "A houndstooth blazer with a cable-knit top and leather trousers."],
  ["denim-stack-on-stool", "jeans", "بنطال جينز غامق", "Dark wash jeans", 1250, "بنطال جينز بدرجة زرقاء غامقة وقصّة مستقيمة.", "Dark blue jeans with a straight cut."],
  ["waffle-cotton-robe", "home-wear", "روب قطن بنقشة الوافل", "Waffle cotton robe", 1050, "روب قطني بنقشة الوافل وحزام للربط.", "A cotton waffle robe with a tie belt."],
];

const catalogue = demoStore({
  name, description,
  categories: [
    ["abayas", "عبايات وجلابيات", "Abayas and galabeyas", photo("scene-tile-1")],
    ["sets", "أطقم وبليزرات", "Sets and blazers", photo("scene-tile-2")],
    ["jeans", "جينز", "Jeans", photo("scene-tile-3")],
    ["home-wear", "ملابس بيتي", "Home wear", photo("scene-tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price,
    { isFeatured: category === "abayas", description: L(detailAr, detailEn), variants: category === "jeans" ? waists : sizes, sold90: 0 },
  ]),
});

export const demo = { ...catalogue, products: catalogue.products.map(product => ({ ...product, rating: null })) };
