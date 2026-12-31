import { defineApp } from "../manifest";

/** F-208: price and barcode labels for products. Built in: nothing is stored, the labels are drawn when printed. */
export default defineApp({
  id: "label_printer",
  slug: "label-printer",
  kind: "app",
  category: "orders",
  mechanism: "server",
  name: { ar: "ملصقات المنتجات", en: "Product labels" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "اطبع ملصقات بالسعر والباركود لمنتجاتك.",
    en: "Print price and barcode labels for your products.",
  },
  description: {
    ar: "اختر المنتجات وعدد الملصقات والمقاس، ثم اطبع على ورق ملصقات A4 أو على طابعة ملصقات. يُنشأ الباركود من رمز المنتج (SKU) أو من الباركود المسجّل للخيار.",
    en: "Pick the products, how many labels and the size, then print on A4 label sheets or a label printer. The barcode is made from the product's SKU, or from the barcode saved on the option.",
  },
  highlights: [
    { ar: "ورق A4 أو طابعة ملصقات", en: "A4 sheets or a label printer" },
    { ar: "ملصق لكل خيار، مثل المقاس واللون", en: "A label for each option, like size and colour" },
    { ar: "اختر ما يظهر: الاسم والسعر والباركود", en: "Choose what shows: name, price and barcode" },
  ],
  keywords: ["barcode", "label", "labels", "price tag", "sticker", "print", "sku", "باركود", "ملصق", "استيكر"],
  icon: { background: "#145163", foreground: "#FFFFFF", dark: true },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "label_printer",
  surfaces: [],
});
