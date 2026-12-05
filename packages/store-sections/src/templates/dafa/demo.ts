import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const photo = (slug: string) => editionPhoto("winter-wear", slug);
export const name = L("دفا", "Dafa");
export const description = L("معاطف وجواكت وتريكو وأوشحة وقبعات للشتاء.", "Winter coats, jackets, knitwear, scarves and hats.");

const garmentSizes = ["S", "M", "L", "XL"].map(size => L(size, size));
const oneSize = [L("مقاس واحد", "One size")];
const gloveSizes = ["S/M", "L/XL"].map(size => L(size, size));
const sizesFor = (category: string, slug: string) => category !== "scarves-hats" ? garmentSizes : slug.endsWith("gloves") ? gloveSizes : oneSize;

type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
const pieces: Piece[] = [
  ["camel-wool-coat", "coats", "معطف صوف جملي", "Camel wool coat", 2450, "معطف طويل بياقة عريضة وحزام.", "A long coat with wide lapels and a belt."],
  ["forest-puffer-jacket", "jackets", "جاكيت مبطّن أخضر", "Forest green puffer jacket", 1850, "جاكيت مبطّن بخياطة مربعات وياقة عالية.", "A quilted jacket with a high collar."],
  ["cream-cable-sweater", "sweaters", "بلوفر تريكو مجدول كريمي", "Cream cable-knit sweater", 890, "بلوفر بياقة مستديرة ونقشة مجدولة.", "A round-neck sweater with a cable pattern."],
  ["grey-wool-scarf", "scarves-hats", "وشاح صوف فحمي", "Charcoal wool scarf", 450, "وشاح صوف بأطراف مهدّبة قصيرة.", "A wool scarf with a short fringe."],
  ["charcoal-overcoat", "coats", "معطف صوف فحمي", "Charcoal wool overcoat", 2690, "معطف مستقيم بثلاثة أزرار.", "A straight coat with three buttons."],
  ["black-biker-jacket", "jackets", "جاكيت جلد صناعي أسود", "Black faux-leather jacket", 1690, "جاكيت بسحاب أمامي وياقة قصيرة.", "A zip-front jacket with a short collar."],
  ["forest-turtleneck", "sweaters", "بلوفر بياقة عالية أخضر", "Forest green turtleneck", 790, "بلوفر تريكو مضلّع بياقة عالية.", "A ribbed knit sweater with a high neck."],
  ["oat-knit-beanie", "scarves-hats", "قبعة تريكو بيج", "Oat knit beanie", 290, "قبعة تريكو مضلّع.", "A ribbed knit beanie."],
  ["oat-teddy-coat", "coats", "معطف تيدي بيج", "Oat teddy coat", 2190, "معطف من قماش التيدي بجيوب كبيرة.", "A teddy-fleece coat with large pockets."],
  ["brown-suede-jacket", "jackets", "جاكيت شامواه بني", "Brown faux-suede jacket", 1950, "جاكيت شامواه صناعي ببطانة فليس كريمية.", "A faux-suede jacket with a cream fleece lining."],
  ["camel-zip-cardigan", "sweaters", "كارديغان تريكو جملي بسحاب", "Camel zip cardigan", 1050, "كارديغان تريكو سميك بسحاب أمامي.", "A chunky-knit cardigan with a front zip."],
  ["green-knit-gloves", "scarves-hats", "قفازات تريكو خضراء", "Green knit gloves", 320, "قفازات من التريكو بحافة مضلّعة.", "Knitted gloves with ribbed cuffs."],
];

const catalogue = demoStore({
  name, description,
  categories: [
    ["coats", "معاطف", "Coats", photo("scene-tile-1")],
    ["jackets", "جواكت", "Jackets", photo("scene-tile-2")],
    ["sweaters", "تريكو", "Sweaters", photo("scene-tile-3")],
    ["scarves-hats", "أوشحة وقبعات", "Scarves and hats", photo("scene-tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { isFeatured: category === "coats", description: L(detailAr, detailEn), variants: sizesFor(category, slug), sold90: 0 },
  ]),
});

export const demo = { ...catalogue, products: catalogue.products.map(product => ({ ...product, rating: null })) };
