import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const photo = (slug: string) => editionPhoto("uniforms-scrubs", slug);
export const name = L("مهنة", "Mihna");
export const description = L("سكراب وبالطو أبيض وأزياء المطبخ والعمل.", "Scrubs, lab coats, kitchen and work uniforms.");

/** Garments come in S to XXL; aprons are one size, so they are added straight to the cart. */
export const SIZES = ["S", "M", "L", "XL", "XXL"].map(size => L(size, size));
type Garment = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
// Interleaved by category, so the newest four show one of each line of work.
const garments: Garment[] = [
  ["teal-scrub-set", "scrubs", "طقم سكراب بترولي", "Petrol teal scrub set", 1250, "بلوزة بياقة على شكل V وبنطال مستقيم.", "A V-neck top and straight-leg trousers."],
  ["long-white-lab-coat", "lab-coats", "بالطو أبيض طويل", "Long white lab coat", 1050, "بالطو بياقة مفتوحة وثلاثة جيوب.", "A notched-lapel coat with three pockets."],
  ["white-chef-jacket", "kitchen-cafe", "جاكيت شيف أبيض", "White chef jacket", 950, "جاكيت بصفّين من الأزرار البيضاء.", "A double-breasted jacket with plain white buttons."],
  ["navy-work-jacket", "work-reception", "جاكيت عمل كحلي", "Navy work jacket", 1190, "جاكيت قطن بجيوب على الصدر.", "A cotton jacket with chest pockets."],
  ["navy-scrub-set", "scrubs", "طقم سكراب كحلي", "Navy scrub set", 1350, "بلوزة بسحّاب عند الرقبة وبنطال بأساور عند الكاحل.", "A zip-neck top and jogger trousers."],
  ["short-white-lab-coat", "lab-coats", "بالطو أبيض قصير", "Short white lab coat", 850, "بالطو قصير يُغلق بأزرار كبس.", "A short coat that closes with press studs."],
  ["navy-bib-apron", "kitchen-cafe", "مريلة صدر كحلية", "Navy bib apron", 420, "مريلة من قماش الكانفاس بأحزمة بمظهر الجلد.", "A canvas bib apron with leather-look straps."],
  ["teal-polo-shirt", "work-reception", "قميص بولو بترولي", "Petrol teal polo shirt", 450, "قميص بولو سادة بياقة وأزرار.", "A plain polo shirt with a collar and buttons."],
  ["grey-scrub-top", "scrubs", "بلوزة سكراب رمادية", "Light grey scrub top", 650, "بلوزة بياقة على شكل V وجيبين أماميين.", "A V-neck top with two front pockets."],
  ["stand-collar-lab-coat", "lab-coats", "بالطو بياقة مرتفعة", "Stand-collar lab coat", 1100, "بالطو أبيض بياقة مرتفعة وإغلاق جانبي.", "A white coat with a stand collar and a side closing."],
  ["grey-waist-apron", "kitchen-cafe", "مريلة وسط رمادية", "Light grey waist apron", 320, "مريلة تُربط عند الوسط بجيب عريض.", "A waist apron with one wide pocket."],
  ["grey-work-trousers", "work-reception", "بنطال عمل رمادي", "Light grey work trousers", 690, "بنطال بجيوب جانبية.", "Trousers with side pockets."],
];

const catalogue = demoStore({
  name, description,
  categories: [
    ["scrubs", "سكراب طبي", "Scrubs", photo("scene-tile-1")],
    ["lab-coats", "البالطو الأبيض", "Lab coats", photo("scene-tile-2")],
    ["kitchen-cafe", "المطبخ والمقهى", "Kitchen and café", photo("scene-tile-3")],
    ["work-reception", "العمل والاستقبال", "Work and reception", photo("scene-tile-4")],
  ],
  products: garments.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, {
      isFeatured: category === "scrubs", description: L(detailAr, detailEn), sold90: 0,
      ...(!slug.endsWith("-apron") && { variants: SIZES }),
    },
  ]),
});

export const demo = { ...catalogue, products: catalogue.products.map(product => ({ ...product, rating: null })) };
