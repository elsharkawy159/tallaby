import { describe, expect, it } from "vitest";
import { exactPatterns, francoPattern, typoPatterns } from "../connectors/search-patterns.lib";
import { asksBestSellers, budgetIn, searchTerms, topicsIn } from "./search-terms.lib";

describe("searchTerms", () => {
  it("keeps what the shopper wants, their size and budget", () => {
    const search = searchTerms("عايز جزمة سودا مقاس 42 تحت 500 جنيه");
    expect(search.maxPrice).toBe(500);
    expect(search.groups).toHaveLength(3);
    expect(search.groups[0]).toEqual(expect.arrayContaining(["جزمه", "حذاء", "shoes"]));
    expect(search.groups[1]).toEqual(expect.arrayContaining(["اسود", "سودا"]));
    expect(search.groups[2]).toEqual(["42"]);
  });

  it("reads budgets in any digits and both languages", () => {
    expect(budgetIn("ميزانيتي ٥٠٠")).toBe(500);
    expect(budgetIn("anything under 1,000?")).toBe(1000);
    expect(budgetIn("مقاس 42")).toBeUndefined();
  });

  it("reads \"anything but\"", () => {
    for (const text of ["عندكم ايه غير الشموع؟", "what do you have besides candles?", "في حاجة ماعدا الشموع"]) {
      const search = searchTerms(text);
      expect(search.groups, text).toEqual([]);
      expect(search.exclude, text).toEqual([expect.arrayContaining(["شمعه", "شموع", "candles"])]);
    }
    expect(searchTerms("شنطة غير السودا")).toMatchObject({ groups: [expect.arrayContaining(["شنطه"])], exclude: [expect.arrayContaining(["سودا"])] });
    for (const text of ["في حاجة غير كده؟", "عايز شنطة", "غير متاح؟", "شموع من غير ريحة"]) expect(searchTerms(text).exclude, text).toBeUndefined();
  });

  it("hears a question about best sellers, and searches only for what it names", () => {
    for (const text of ["ايه المنتجات الأكثر مبيعاً عندك؟", "اكتر حاجة بتتباع عندكم", "What are your best sellers?", "your most popular products"]) {
      expect(asksBestSellers(text), text).toBe(true);
      expect(searchTerms(text).groups, text).toEqual([]);
    }
    expect(searchTerms("اكتر مج مبيعا")).toMatchObject({ groups: [expect.arrayContaining(["مج"])] });
    for (const text of ["عايز اكتر من مج", "what do you sell?", "عايز اعمل طلب"]) expect(asksBestSellers(text), text).toBe(false);
  });

  it("finds a thermal bottle for \"ترمس\"", () => {
    const { groups, maxPrice } = searchTerms("عايز ترمس تحت 300 جنيه");
    expect(maxPrice).toBe(300);
    expect(groups).toEqual([expect.arrayContaining(["ترمس", "حراري", "حراريه", "thermal", "insulated"])]);
  });

  it("finds the cheapest", () => expect(searchTerms("ارخص شنطة عندكم")).toMatchObject({ sort: "cheapest" }));

  it("has no product words for talk or questions about the store", () => {
    for (const text of ["عندكم ايه؟", "الشحن بكام؟", "ينفع ادفع كاش", "what do you have?", "What do you sell?", "بتبيعوا ايه؟"]) expect(searchTerms(text).groups).toEqual([]);
  });

  it("knows what a question is about", () => {
    expect([...topicsIn("ممكن ارجع المنتج لو مش عاجبني؟")]).toEqual(["returns"]);
    expect([...topicsIn("بتوصلوا المنصورة؟")]).toEqual(["delivery"]);
    expect([...topicsIn("وصلتني الشمعة مكسورة")]).toEqual(["returns"]);
    expect([...topicsIn("بتشحنوا اسكندرية؟")]).toEqual(["delivery"]);
    expect([...topicsIn("عايز شنطة سودا")]).toEqual([]);
  });
});

describe("search patterns", () => {
  it("matches numbers whole and short words at a word start", () => {
    expect(exactPatterns(["42"])).toEqual(["% 42 %", "% ال42 %"]);
    expect(exactPatterns(["شنط"])).toEqual(["% شنط%", "% الشنط%"]);
  });
  it("lets no pattern character in", () => {
    expect(exactPatterns(["a%b", "_"])).toEqual([]);
    expect(typoPatterns(["a%bcd"])).toEqual([]);
  });
  it("writes Franco in Arabic consonants", () => {
    expect(francoPattern(["samsong"])).toBe("% سمسنج%");
    expect(francoPattern(["bag"])).toBeNull();
  });
});
