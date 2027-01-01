import { describe, expect, it } from "vitest";
import type { ProductFact } from "../connectors/store-connector.types";
import { withoutStockClaims } from "./option-stock.lib";

const shoe = (available: boolean | null, more: Partial<ProductFact> = {}): ProductFact => ({
  id: "1", title: "كوتشي رياضي", price: 850, listPrice: null, currency: "EGP", available: true, preorder: false, image: null, path: "https://shop.com/p", summary: "",
  options: [["اللون", "أسود"], ["اللون", "أبيض"], ["المقاس", "42"], ["المقاس", "43"]].map(([name, value]) => ({ name: `${name} / ${value}`, available, price: null })), ...more,
});

describe("withoutStockClaims", () => {
  it("never says that an option of unknown stock is available", () => {
    const text = withoutStockClaims("الكوتشي متاح بمقاس 42 باللون الأسود.", "الكوتشي الاسود مقاس 42 موجود؟", [shoe(null)], "Arabic");
    expect(text).toBe("أسود، 42 من اختيارات كوتشي رياضي. صفحة المنتج بتوضح لو الاختيار ده لسه موجود دلوقتي.");
    expect(withoutStockClaims("Yes, size 42 is available.", "is it in size 42?", [shoe(null)], "English")).toBe("كوتشي رياضي comes in 42. The product's page shows if that option is in stock now.");
  });

  it("knows an option in other words", () => {
    const candle = shoe(null, { title: "شمعة ياسمين", options: ["صغير", "كبير", "L"].map((value) => ({ name: `الحجم / ${value}`, available: null, price: null })) });
    expect(withoutStockClaims("الحجم الكبير متاح.", "الشمعة الكبيرة متاحة؟", [candle], "Arabic")).toMatch(/^كبير من اختيارات/);
    expect(withoutStockClaims("أيوه متاح.", "فيه لارج؟", [candle], "Arabic")).toMatch(/^L من اختيارات/);
  });

  it("says where the stock is when no option was named", () => {
    expect(withoutStockClaims("متاح كوتشي رياضي خفيف.", "عايز كوتشي", [shoe(null)], "Arabic")).toBe("متاح كوتشي رياضي خفيف. صفحة المنتج بتوضح الموجود دلوقتي من كل اختيار.");
    const already = "متاح كوتشي، وصفحة المنتج فيها المقاسات.";
    expect(withoutStockClaims(already, "عايز كوتشي", [shoe(null)], "Arabic")).toBe(already);
  });

  it("keeps the list when that is the question", () => {
    expect(withoutStockClaims("متاح بمقاس 42 و43.", "الابيض فيه مقاسات ايه؟", [shoe(null)], "Arabic")).toMatch(/^متاح بمقاس 42 و43\. صفحة المنتج/);
  });

  it("leaves everything else as it is", () => {
    const card = "السعر موجود على الكارت.";
    expect(withoutStockClaims(card, "مقاس 42؟", [shoe(null)], "Arabic")).toBe(card);
    const text = "الكوتشي متاح بمقاس 42.";
    for (const product of [shoe(true), shoe(null, { available: false }), shoe(null, { options: [] })]) expect(withoutStockClaims(text, "مقاس 42؟", [product], "Arabic")).toBe(text);
    const no = "مقاس 45 مش من اختيارات الكوتشي.";
    expect(withoutStockClaims(no, "مقاس 42؟", [shoe(null)], "Arabic")).toBe(no);
  });
});
