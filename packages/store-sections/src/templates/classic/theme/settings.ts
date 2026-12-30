/** Classic's own settings (`config/settings_schema.json`, ROADMAP F-148): what every page's files read as `settings.<id>`. */
import { L } from "../../../designs/_kit";

export const CLASSIC_SETTINGS_SCHEMA = [
  {
    name: L("بطاقة المنتج", "Product card"),
    settings: [
      { type: "paragraph", id: "card_about", content: L("للأكثر مبيعًا ومنتجات القسم والمنتجات المشابهة.", "For best sellers, the category row and related products.") },
      { type: "checkbox", id: "card_sale_badge", label: L("نسبة الخصم على الصورة", "Discount on the photo"), default: true },
      { type: "checkbox", id: "card_second_photo", label: L("الصورة الثانية عند تمرير الماوس", "Second photo on hover"), default: true },
      { type: "checkbox", id: "card_add_button", label: L("زر أضف إلى السلة", "Add to Cart button"), default: true },
    ],
  },
];
