/**
 * Classic's own settings (`config/settings_schema.json`, ROADMAP F-148): what
 * every page's files read as `settings.<id>`. Most are used once, in
 * `assets/theme.css`. Every default keeps today's look ("As designed", or an
 * empty colour), so a store that sets nothing looks as before. Colours, fonts,
 * corners and widths of the whole store are its design system, not repeated here.
 */
import { L } from "../../../designs/_kit";

const AS_DESIGNED = { value: "auto", label: L("كما في التصميم", "As designed") };
const color = (id: string, label: ReturnType<typeof L>, info?: ReturnType<typeof L>) => ({ type: "color", id, label, ...(info && { info }) });
const shape = (id: string, label: ReturnType<typeof L>) => ({
  type: "select",
  id,
  label,
  options: [AS_DESIGNED, { value: "square", label: L("مربع", "Square") }, { value: "rounded", label: L("زوايا ناعمة", "Rounded") }, { value: "pill", label: L("دائري بالكامل", "Pill") }],
  default: "auto",
});
const EMPTY = L("اتركه فارغًا للون المتجر.", "Leave it empty for the store's color.");

const scheme = (n: number, name: ReturnType<typeof L>) => ({
  name,
  settings: [
    color(`scheme_${n}_background`, L("الخلفية", "Background"), EMPTY),
    color(`scheme_${n}_text`, L("النص", "Text"), EMPTY),
    color(`scheme_${n}_button`, L("الأزرار", "Buttons"), EMPTY),
    color(`scheme_${n}_button_text`, L("نص الأزرار", "Button text"), EMPTY),
  ],
});

export const CLASSIC_SETTINGS_SCHEMA = [
  {
    name: L("الأزرار", "Buttons"),
    settings: [
      shape("button_shape", L("الشكل", "Shape")),
      color("button_background", L("اللون", "Color"), EMPTY),
      color("button_text", L("لون النص", "Text color"), EMPTY),
    ],
  },
  {
    name: L("بطاقة المنتج", "Product card"),
    settings: [
      { type: "paragraph", id: "card_about", content: L("للأكثر مبيعًا ومنتجات القسم والمنتجات المشابهة.", "For best sellers, the category row and related products.") },
      { type: "checkbox", id: "card_sale_badge", label: L("نسبة الخصم على الصورة", "Discount on the photo"), default: true },
      color("card_sale_color", L("لون الخصم", "Discount color"), EMPTY),
      { type: "checkbox", id: "card_second_photo", label: L("الصورة الثانية عند تمرير الماوس", "Second photo on hover"), default: true },
      { type: "checkbox", id: "card_add_button", label: L("زر أضف إلى السلة", "Add to Cart button"), default: true },
      { type: "checkbox", id: "card_photo_border", label: L("إطار حول الصورة", "Line around the photo"), default: true },
      {
        type: "select",
        id: "card_corners",
        label: L("زوايا الصورة", "Photo corners"),
        options: [AS_DESIGNED, { value: "0", label: L("حادة", "Sharp") }, { value: "8", label: L("ناعمة", "Soft") }, { value: "24", label: L("مستديرة", "Round") }],
        default: "auto",
      },
      { type: "select", id: "card_align", label: L("مكان النص", "Text position"), options: [{ value: "start", label: L("في البداية", "Start") }, { value: "center", label: L("في المنتصف", "Center") }], default: "start" },
      { type: "range", id: "card_title_lines", label: L("أقصى عدد لأسطر الاسم", "Most lines of the name"), min: 1, max: 3, step: 1, default: 2 },
    ],
  },
  {
    name: L("النماذج والحقول", "Forms and fields"),
    settings: [
      shape("field_shape", L("شكل الحقول", "Field shape")),
      color("field_background", L("خلفية الحقول", "Field background"), EMPTY),
      color("field_border", L("إطار الحقول", "Field line"), EMPTY),
    ],
  },
  {
    name: L("السلة", "Cart"),
    settings: [
      { type: "paragraph", id: "cart_about", content: L("لصفحة السلة.", "For the cart page.") },
      shape("cart_photo_shape", L("شكل صور المنتجات", "Product photo shape")),
      color("cart_summary_background", L("خلفية الملخص", "Summary background"), L("اتركه فارغًا بلا خلفية.", "Leave it empty for none.")),
    ],
  },
  {
    name: L("الهيدر", "Header"),
    settings: [
      { type: "paragraph", id: "header_about", content: L("القائمة والشعار والألوان في صفحة الهيدر والفوتر.", "The menu, logo and colors are on the Header & footer page.") },
      { type: "checkbox", id: "header_shadow", label: L("ظل تحت الهيدر", "Shadow under the header"), default: false },
      { type: "select", id: "header_menu_size", label: L("حجم روابط القائمة", "Menu link size"), options: [AS_DESIGNED, { value: "14", label: L("صغير", "Small") }, { value: "16", label: L("متوسط", "Medium") }, { value: "18", label: L("كبير", "Large") }], default: "auto" },
    ],
  },
  scheme(1, L("ألوان ١: هادئة", "Colors 1: soft")),
  scheme(2, L("ألوان ٢: لون المتجر", "Colors 2: brand")),
  scheme(3, L("ألوان ٣: داكنة", "Colors 3: dark")),
];
