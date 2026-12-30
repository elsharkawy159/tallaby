import { StoreCampaignEmail } from "../src/index.js";
import { items, sampleStore } from "./_fixtures.js";

const shop = "https://sara.tallaby.com";

export default function CustomerStoreCampaign() {
  return StoreCampaignEmail({
    locale: "ar",
    brand: sampleStore,
    storeName: sampleStore.name,
    subject: "تخفيضات نهاية الموسم وصلت",
    style: { headerColor: null, buttonColor: null, backgroundColor: null, font: "store" },
    blocks: [
      { type: "header", align: "center" },
      { type: "heading", text: "تخفيضات نهاية الموسم", align: "center" },
      { type: "text", text: "خصم **20%** على كل المفارش حتى نهاية الأسبوع.\n\n- شحن سريع\n- استبدال خلال 14 يومًا", align: "center" },
      { type: "coupon", code: "SARA20", text: "اكتب الكود عند الدفع" },
      {
        type: "products",
        layout: "grid",
        items: [
          { name: "مفرش كتان", imageUrl: items[0]!.imageUrl, url: `${shop}/products/linen`, price: "350 جنيه", oldPrice: "420 جنيه" },
          { name: "طقم فوط قطن", imageUrl: items[1]!.imageUrl, url: `${shop}/products/towels`, price: "180 جنيه" },
          { name: "وسادة", imageUrl: null, url: `${shop}/products/pillow`, price: "95 جنيه" },
        ],
      },
      { type: "divider" },
      { type: "button", label: "تسوق الآن", href: shop, align: "center" },
      { type: "social", links: [{ platform: "instagram", label: "Instagram", url: "https://www.instagram.com/sara" }] },
    ],
    footer: { note: "", email: "hello@sara-home.com", phone: "01012345678", whatsapp: null, address: "12 شارع النيل، القاهرة، مصر" },
    unsubscribeUrl: `${shop}/api/email/unsubscribe?token=x`,
  });
}
