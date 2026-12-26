import { defineApp } from "../manifest";

/** Products › Import / Export › Import Products, listed in the App Center too (F-124i, 2026-12-26). */
export default defineApp({
  id: "product_import",
  slug: "product-import",
  kind: "app",
  category: "data",
  mechanism: "import",
  name: { ar: "استيراد المنتجات من ملف", en: "Import products from a file" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: { ar: "أضف مئات المنتجات من ملف Excel أو CSV أو PDF.", en: "Add hundreds of products from an Excel, CSV or PDF file." },
  description: { ar: "ارفع ملفك كما هو ويتعرّف طلبي على الأعمدة. تراجع المنتجات الجاهزة والصفوف التي لن تُضاف وسببها، ولا يُضاف شيء قبل أن توافق. حتى 500 منتج في الملف.", en: "Upload your file as it is and Tallaby works out the columns. You check the products that are ready, and the rows that won't be added and why. Nothing is added before you agree. Up to 500 products a file." },
  highlights: [
    { ar: "ملفك كما هو، دون ترتيب", en: "Your file as it is" },
    { ar: "مراجعة قبل الإضافة", en: "Check before anything is added" },
    { ar: "نموذج جاهز للتنزيل", en: "A template to download" },
  ],
  keywords: ["excel", "csv", "pdf", "bulk import", "import products", "upload products", "istirad"],
  icon: { background: "#E3F5E7", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "builtin",
  settingsRoute: "feature_page",
  opens: "product_import",
  surfaces: ["catalog.import"],
});
