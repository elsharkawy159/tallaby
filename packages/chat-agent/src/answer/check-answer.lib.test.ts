import { describe, expect, it } from "vitest";
import type { ProductFact } from "../connectors/store-connector.types";
import type { ChatOutput } from "../dto/chat.dto";
import type { ChatFacts } from "../facts/find-facts";
import { checkAnswer } from "./check-answer.lib";

const product: ProductFact = { id: "id-1", title: "شمعة فانيليا 200 جرام", price: 180, listPrice: 220, currency: "EGP", available: true, preorder: false, options: [{ name: "أسود / 42", available: true, price: 180 }], image: null, path: "/products/id-1", summary: "بتولع 40 ساعة. كان بـ 95 جنيه." };
const facts = (more: Partial<ChatFacts> = {}): ChatFacts => ({
  products: [{ code: "p1", fact: product }],
  info: { name: "نور", about: null, currency: "EGP", returnPolicy: "الاسترجاع خلال ١٤ يوم", shippingPolicy: null, payment: { methods: ["cash_on_delivery"], cashMaxOrder: 3000, depositRequired: false }, hasWhatsapp: true },
  topics: new Set(["returns", "payment"]),
  delivery: { currency: "EGP", place: "القاهرة", area: { name: "القاهرة", price: 50, daysMin: 2, daysMax: 3, freeOver: 1000 }, areas: [], estimate: false },
  browse: false,
  popular: false,
  budget: null,
  overBudget: false,
  knowledge: [],
  showsProducts: true,
  ...more,
});
const output = (text: string, more: Partial<ChatOutput> = {}): ChatOutput => ({ text, products: [], topic: "products", needsHuman: false, ...more });
const check = (text: string, question = "سؤال", more: Partial<ChatFacts> = {}) => checkAnswer(output(text), facts(more), { text: question, history: [] });

describe("checkAnswer", () => {
  it.each(["الاسترجاع خلال 14 يوم", "التوصيل للقاهرة 50 جنيه من 2 ل 3 أيام", "الشحن مجاني فوق 1,000 جنيه", "بتولع 40 ساعة، وزنها 200 جرام", "مقاس 42 متوفر", "برطمان زجاج 200 جرام", "size 42 left", "الدفع كاش لحد 3000 جنيه"])(
    "accepts what the store says: %s",
    (text) => expect(check(text).ok).toBe(true),
  );

  it.each([
    ["السعر 180 جنيه", "wrong_money"], ["بـ ١٨٠ ج.م", "wrong_money"], ["it is EGP 180", "wrong_money"], ["كان بـ 95 جنيه", "wrong_money"], ["عليها خصم 20%", "wrong_percent"], ["خصم 50%", "wrong_percent"], ["بـ 14 جنيه", "wrong_money"], ["خلال 50 يوم", "wrong_time"], ["بخمسين جنيه بس يعني خمسين جنيه", "wrong_money"],
    ["الاسترجاع خلال 30 يوم", "wrong_time"], ["هيوصلك خلال أسبوع", "wrong_time"], ["delivered in 5 days", "wrong_time"], ["التوصيل خلال أيام عمل قليلة", "wrong_time"], ["لحد عشرة آلاف جنيه", "wrong_money"], ["فاضل 9 قطع", "wrong_number"],
  ])("refuses %s", (text, reason) => expect(check(text)).toEqual({ ok: false, reason }));

  it("doesn't take money, percentages or days from the shopper", () => {
    expect(check("أيوه السعر 100 جنيه", "السعر 100 جنيه صح؟")).toMatchObject({ ok: false });
    expect(check("تمام خصم 50%", "ليا خصم 50%")).toMatchObject({ ok: false });
    expect(check("أيوه 30 يوم", "الاسترجاع 30 يوم صح؟")).toMatchObject({ ok: false });
    expect(check("مقاس 47 مش متوفر", "مقاس 47 موجود؟").ok).toBe(true);
    expect(check("مفيش حاجة تحت 100 جنيه", "حاجة تحت 100", { budget: 100 }).ok).toBe(true);
  });

  it("takes the seller's own answers as proof, and nothing beside them", () => {
    const knowledge = [{ question: "بتغلفوا هدايا؟", answer: "التغليف بـ 25 جنيه وبياخد 3 ايام." }];
    expect(check("التغليف بـ 25 جنيه", "؟", { knowledge }).ok).toBe(true);
    expect(check("التغليف بـ 20 جنيه", "؟", { knowledge })).toMatchObject({ ok: false });
    expect(check("التغليف بـ 25 جنيه")).toMatchObject({ ok: false });
  });

  it("shows only products we sent, once, and no links or codes", () => {
    const result = checkAnswer(output("شوف **p1** على https://evil.test/x", { products: ["p1", "p1", "p9", "id-2"] }), facts(), { text: "؟", history: [] });
    expect(result).toMatchObject({ ok: true, answer: { text: "شوف شمعة فانيليا 200 جرام على", products: [product] } });
  });

  it("drops \"working\" from days, unless the store says it of that number", () => {
    const says = (text: string, more: Partial<ChatFacts> = {}) => {
      const result = check(text, "؟", more);
      return result.ok && result.answer.kind === "ai" ? result.answer.text : result;
    };
    expect(says("بيوصل من 2 لـ 3 أيام عمل")).toBe("بيوصل من 2 لـ 3 أيام");
    expect(says("It takes 2 to 3 business days.")).toBe("It takes 2 to 3 days.");
    const refund = { info: { ...facts().info, returnPolicy: "Refunds take up to 10 working days" } };
    expect(says("الفلوس بترجع خلال 10 أيام عمل", refund)).toBe("الفلوس بترجع خلال 10 أيام عمل");
    expect(says("بيوصل خلال 3 أيام عمل", refund)).toBe("بيوصل خلال 3 أيام");
  });

  it("doesn't speak to a shopper as a woman unless she did", () => {
    const text = (question: string) => {
      const result = check("ممكن تشوفي التفاصيل وتقدري تختاري مقاسك من عندي", question);
      return result.ok && result.answer.kind === "ai" ? result.answer.text : result;
    };
    expect(text("في فستان؟")).toBe("ممكن تشوف التفاصيل وتقدر تختار مقاسك من عندي");
    expect(text("عايزة فستان")).toContain("تشوفي");
    expect(check("ممكن تستبدليها أو ترجعيها وتتابعينا")).toMatchObject({ answer: { text: "ممكن تستبدلها أو ترجعها وتتابعنا" } });
  });

  it("always shows products for \"what do you sell?\", and only ones in stock", () => {
    const soldOut = { code: "p2", fact: { ...product, id: "id-2", available: false } };
    expect(check("بنبيع شموع", "عندكم ايه؟", { browse: true, products: [soldOut, ...facts().products] })).toMatchObject({ answer: { products: [{ id: "id-1" }] } });
    expect(check("بنبيع شموع")).toMatchObject({ answer: { products: [] } });
  });

  it("keeps the right products when only a number in the text was wrong", () => {
    const says = (text: string, more: Partial<ChatFacts> = {}, question = "ايه ارخص شمعة؟") =>
      checkAnswer(output(text, { products: ["p1"] }), facts({ topics: new Set(), ...more }), { text: question, history: [] });
    for (const text of ["أرخص شمعة بـ 180 جنيه", "عليها خصم 50%", "فاضل 9 قطع"]) {
      const result = says(text);
      expect(result, text).toMatchObject({ ok: true, answer: { products: [product], text: "دي أقرب المنتجات لسؤالك، والسعر على كارت كل منتج." } });
      expect(result, text).toHaveProperty("answer.refused");
    }
    expect(says("أقل سعر 180 جنيه", { overBudget: true, budget: 100 })).toMatchObject({ answer: { text: expect.stringContaining("ملقيتش حاجة في الميزانية دي") } });
    expect(says("It is EGP 180", {}, "what is the cheapest candle?")).toMatchObject({ answer: { text: "These are the closest products to your question. Each card shows the price." } });
    expect(says("180 جنيه", { products: [{ code: "p1", fact: { ...product, price: null } }] })).toMatchObject({ answer: { text: "دي أقرب المنتجات لسؤالك، والسعر في صفحة كل منتج." } });
    // A question about delivery or returns isn't answered by a card, and a wrong time is never hidden.
    expect(says("الشحن 30 جنيه", { topics: new Set(["delivery"]) })).toEqual({ ok: false, reason: "wrong_money" });
    expect(says("هتوصلك خلال 9 أيام")).toEqual({ ok: false, reason: "wrong_time" });
  });

  it("adds no start date that the store didn't write", () => {
    const says = (text: string, returnPolicy: string) => {
      const result = check(text, "؟", { info: { ...facts().info, returnPolicy } });
      return result.ok && result.answer.kind === "ai" ? result.answer.text : result;
    };
    expect(says("متاح ترجع المنتج خلال 14 يوم من تاريخ الاستلام.", "خلال 14 يوم")).toBe("متاح ترجع المنتج خلال 14 يوم.");
    expect(says("خلال ١٤ يوم من استلامك للمنتج، والمنتج سليم", "خلال 14 يوم")).toBe("خلال ١٤ يوم، والمنتج سليم");
    expect(says("You can return it within 14 days of receiving your order.", "خلال 14 يوم")).toBe("You can return it within 14 days.");
    expect(says("خلال 14 يوم من تاريخ الاستلام", "الاسترجاع خلال 14 يوم من استلام الطلب")).toBe("خلال 14 يوم من تاريخ الاستلام");
    expect(says("خلال 14 يوم من تاريخ الشراء", "الاسترجاع خلال 14 يوم من استلام الطلب")).toBe("خلال 14 يوم");
  });

  it("never names best sellers: it says it doesn't know, and shows some products", () => {
    const popular = { popular: true, browse: true, topics: new Set<never>() };
    for (const topic of ["products", "unknown"] as const) {
      expect(checkAnswer(output("الأكثر مبيعًا عندنا شمعة الفانيليا", { topic }), facts(popular), { text: "ايه الأكثر مبيعًا؟", history: [] })).toMatchObject({
        answer: { text: "معنديش معلومة عن الأكثر مبيعًا، لكن دي منتجات من المتجر.", products: [product] },
      });
    }
    expect(checkAnswer(output("Our best seller"), facts({ ...popular, products: [] }), { text: "best sellers?", history: [] })).toMatchObject({ answer: { text: "I don't know which products sell the most.", products: [] } });
  });

  it("offers a person when it doesn't know, and nothing to buy off topic", () => {
    expect(checkAnswer(output("مش عارف", { topic: "unknown" }), facts(), { text: "؟", history: [] })).toMatchObject({ answer: { handoff: true } });
    expect(checkAnswer(output("بساعد في المتجر بس", { topic: "off_topic", products: ["p1"] }), facts(), { text: "؟", history: [] })).toMatchObject({ answer: { handoff: false, products: [], delivery: null } });
    const noWhatsapp = facts({ info: { ...facts().info, hasWhatsapp: false } });
    expect(checkAnswer(output("مش عارف", { topic: "unknown" }), noWhatsapp, { text: "؟", history: [] })).toMatchObject({ answer: { handoff: false } });
    expect(check("   ")).toEqual({ ok: false, reason: "empty" });
  });
});
