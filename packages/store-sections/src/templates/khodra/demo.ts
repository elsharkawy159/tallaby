import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const photo = (slug: string) => editionPhoto("landing/khodra", slug);
export const name = L("خضرة", "Khodra");
export const description = L("مسحوق خضراوات للمشروبات الباردة.", "Greens powder for cold drinks.");

function product(slug: string, category: string, ar: string, en: string, price: number, detail: ReturnType<typeof L>, isFeatured = false): DemoProductRow {
  return [slug, category, ar, en, photo(slug), price, { description: detail, isFeatured, sold90: 0 }];
}

const catalogue = demoStore({
  name, description,
  categories: [
    ["drinks", "مشروبات", "Drinks", photo("greens-apple-pouch")],
    ["accessories", "إكسسوارات", "Accessories", photo("shaker-bottle")],
  ],
  products: [
    product("greens-apple-pouch", "drinks", "مسحوق الخضراوات بالتفاح", "Apple greens powder", 395,
      L("سبانخ وكرنب أجعد وتفاح أخضر وزنجبيل ونعناع وبذور الشيا. يُخلط بالماء البارد.", "Spinach, kale, green apple, ginger, mint and chia seeds. Stir into cold water."), true),
    product("greens-mint-pouch", "drinks", "مسحوق الخضراوات بالنعناع", "Mint greens powder", 395,
      L("مزيج من السبانخ والكرنب الأجعد والنعناع في عبوة بسحّاب.", "Spinach, kale and mint in a resealable pouch.")),
    product("greens-original-pouch", "drinks", "مسحوق الخضراوات الأصلي", "Original greens powder", 375,
      L("مزيج من السبانخ والكرنب الأجعد وبذور الشيا.", "A blend of spinach, kale and chia seeds.")),
    product("greens-sachets-box", "drinks", "أظرف مسحوق الخضراوات", "Greens powder sticks", 185,
      L("خمسة أظرف من مزيج التفاح الأخضر، كل ظرف لكأس واحد.", "Five sticks of the green apple mix, each portioned for one glass.")),
    product("shaker-bottle", "accessories", "زجاجة خلط", "Shaker bottle", 160,
      L("زجاجة شفافة بغطاء لولبي لرجّ الماء والمسحوق معاً.", "A clear bottle with a screw lid for shaking powder and water together.")),
  ],
});

export const demo = { ...catalogue, products: catalogue.products.map(product => ({ ...product, rating: null })) };
