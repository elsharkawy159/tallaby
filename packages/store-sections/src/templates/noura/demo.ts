import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const photo = (slug: string) => editionPhoto("womens-tops", slug);
export const name = L("نورة", "Noura");
export const description = L("بلوزات وقمصان وأطقم نسائية للإطلالات اليومية.", "Women's blouses, shirts and matching sets for every day.");

const sizes = ["S", "M", "L", "XL"].map(size => L(size, size));
type Garment = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
const garments: Garment[] = [
  ["sky-satin-blouse", "blouses", "بلوزة ساتان سماوية", "Sky blue satin blouse", 890, "بلوزة ساتان برباط عند الياقة وأكمام طويلة.", "A satin blouse with a tie collar and long sleeves."],
  ["terracotta-linen-shirt", "shirts", "قميص كتان طوبي", "Terracotta linen shirt", 950, "قميص بأزرار أمامية وأكمام قابلة للطي.", "A button-front shirt with roll-up sleeves."],
  ["butter-pleated-blouse", "blouses", "بلوزة صفراء بكسرات", "Butter yellow pleated blouse", 790, "بلوزة بكسرات طولية وياقة مرتفعة.", "A high-collar blouse with narrow vertical pleats."],
  ["sand-linen-set", "matching-sets", "طقم كتان رملي", "Sand linen set", 1650, "قميص كتان بأزرار وبنطال واسع باللون نفسه.", "A linen button-down shirt and matching wide-leg trousers."],
  ["cream-tailored-vest", "light-layers", "صديري كريمي بأزرار", "Cream tailored vest", 680, "صديري بأربعة أزرار وجيبين أماميين.", "A four-button vest with two front pockets."],
  ["blue-stripe-shirt", "shirts", "قميص أزرق مخطط", "Blue striped shirt", 750, "قميص بخطوط رفيعة وجيب أمامي.", "A fine-striped shirt with a front pocket."],
  ["terracotta-crepe-set", "matching-sets", "طقم كريب طوبي", "Terracotta crêpe set", 1490, "تونيك طويل الأكمام وبنطال مستقيم بخصر مطاطي.", "A long-sleeved tunic and straight trousers with an elastic waist."],
  ["white-poplin-blouse", "blouses", "بلوزة بوبلين بيضاء", "White poplin blouse", 720, "بلوزة قطن بأزرار أمامية وياقة قصيرة وأكمام واسعة.", "A cotton button-front blouse with a short collar and full sleeves."],
  ["butter-knit-cardigan", "light-layers", "كارديغان أصفر فاتح", "Butter yellow knit cardigan", 850, "كارديغان بأزرار أمامية وحواف مضلعة.", "A button-front cardigan with ribbed edges."],
  ["ecru-denim-shirt", "shirts", "قميص دنيم عاجي", "Ecru denim shirt", 990, "قميص دنيم بأزرار وجيبين أماميين.", "A button-front denim shirt with two front pockets."],
  ["sky-knit-set", "matching-sets", "طقم تريكو سماوي", "Sky blue knit set", 1550, "بلوزة تريكو وتنورة طويلة باللون نفسه.", "A knit top and a matching long skirt."],
  ["sky-light-kimono", "light-layers", "كيمونو سماوي خفيف", "Light sky blue kimono", 695, "كيمونو مفتوح بأكمام واسعة.", "An open-front kimono with wide sleeves."],
];

const catalogue = demoStore({
  name, description,
  categories: [
    ["blouses", "بلوزات", "Blouses", photo("scene-tile-1")],
    ["shirts", "قمصان", "Shirts", photo("scene-tile-2")],
    ["matching-sets", "أطقم", "Matching sets", photo("scene-tile-3")],
    ["light-layers", "قطع خارجية خفيفة", "Light layers", photo("scene-tile-4")],
  ],
  products: garments.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { isFeatured: category === "blouses", description: L(detailAr, detailEn), variants: sizes, sold90: 0 },
  ]),
});

export const demo = { ...catalogue, products: catalogue.products.map(product => ({ ...product, rating: null })) };
