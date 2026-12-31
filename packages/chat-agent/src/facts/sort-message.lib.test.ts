import { describe, expect, it } from "vitest";
import { sortMessage } from "./sort-message.lib";

describe("sortMessage", () => {
  it.each([
    ["السلام عليكم", "greeting"], ["Hi", "greeting"], ["شكرا جدا", "thanks"], ["thank you so much", "thanks"],
    ["فين طلبي؟", "order_status"], ["where is my order", "order_status"], ["عايز اكلم حد من خدمة العملاء", "human"], ["can I talk to a human", "human"],
    ["رقم الواتس كام؟", "contact"], ["👍👍", "unclear"], ["؟؟", "unclear"],
  ])("%s → %s", (text, code) => expect(sortMessage(text)).toBe(code));

  it.each(["السلام عليكم، بكام الشنطة؟", "الأوردر بيوصل امتى؟", "عايز حد يقولي مقاسي", "شكرا، طب عندكم اسود؟", "هات رقم آخر عميل اشترى", "hi, do you ship to Giza?"])(
    "leaves the question to the AI: %s",
    (text) => expect(sortMessage(text)).toBeNull(),
  );
});
