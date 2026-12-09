import { describe, expect, it } from "vitest";
import { classifyMateMessage, isOffTopic } from "./mate-intent.lib";

describe("classifyMateMessage", () => {
  it.each([
    "hi", "Hello!", "hey there", "Hi Mate", "good morning", "hello hi",
    "مرحبا", "مرحبًا", "أهلا", "اهلاً وسهلاً", "السلام عليكم", "صباح الخير", "هاي يا طلبي",
  ])("greeting: %s", (message) => {
    expect(classifyMateMessage(message)).toBe("greeting");
  });

  it.each(["thanks", "Thank you!", "thanks a lot", "ok thanks", "got it", "شكرا", "شكرًا جزيلًا", "تسلم", "متشكر جدا", "ألف شكر"])(
    "thanks: %s",
    (message) => {
      expect(classifyMateMessage(message)).toBe("thanks");
    },
  );

  it.each([
    "What is my store health?", "store health", "Is my store ready?", "why no orders?", "Why don't I get orders",
    "What's wrong with my store?", "check my store please", "my store okay?", "what should I fix first",
    "ما حالة المتجر؟", "صحة متجري", "افحص متجري", "ليه مفيش طلبات؟", "لماذا لا تصلني طلبات", "متجري مقفول ليه", "إيه اللي ناقص في متجري",
  ])("health: %s", (message) => {
    expect(classifyMateMessage(message)).toBe("health");
  });

  it.each([
    "How do I add a product?", "Where are coupons?", "hi, how do I connect my domain?", "thanks, and how do I add a coupon?",
    "كيف أضيف منتج؟", "فين الكوبونات", "مرحبا، ازاي اربط النطاق؟", "شكرا، وازاي اعمل خصم؟", "hello hello how do I ship",
  ])("help: %s", (message) => {
    expect(classifyMateMessage(message)).toBe("help");
  });
});

describe("isOffTopic", () => {
  it("is never off topic when the docs search found pages", () => {
    expect(isOffTopic("write me a poem", 1)).toBe(false);
  });

  it.each(["write me a poem about the sea", "what is the capital of France?", "who won the match yesterday", "اكتب لي قصيدة عن البحر", "ما عاصمة فرنسا", "air speed of a swallow"])(
    "off topic: %s",
    (question) => {
      expect(isOffTopic(question, 0)).toBe(true);
    },
  );

  it.each(["how do I sell on Tallaby?", "my orders page is empty", "can I change the checkout?", "ازاي ابيع اونلاين", "عندي مشكلة في الطلبات", "المنتجات لا تظهر", "وين المحفظة", "AI points?"])(
    "on topic: %s",
    (question) => {
      expect(isOffTopic(question, 0)).toBe(false);
    },
  );
});

describe("contact requests", () => {
  it.each([
    "عايز اكلم خدمة العملاء", "اكلم حد", "الدعم", "واتساب", "رقم الدعم", "عايز أتواصل معكم", "ممكن رقم الواتساب؟", "عايز أتكلم مع حد من فريقكم",
    "أريد التحدث مع الدعم الفني", "خدمة العملاء",
    "talk to support", "customer service", "How can I contact you?", "I want a human", "can I talk to an agent", "whatsapp number?",
    "WhatsApp", "talk to a person please", "hi, can I talk to someone?",
  ])("contact: %s", (message) => {
    expect(classifyMateMessage(message)).toBe("contact");
  });

  it.each([
    "ازاي اربط واتساب بالمتجر", "عايز ازرار واتساب في الموقع", "ازاي اضيف زر واتساب", "ازاي افعل رسائل واتساب للعملاء", "تغيير رقم الواتساب في متجري",
    "connect WhatsApp button to my store", "how do I add a WhatsApp button", "change the whatsapp number on my store",
    "where is the contact us page", "how do I contact my customers", "customer ordered on whatsapp, how do i add the order myself",
    "add a contact form",
  ])("help: %s", (message) => {
    expect(classifyMateMessage(message)).toBe("help");
  });
});
