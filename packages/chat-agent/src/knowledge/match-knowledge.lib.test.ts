import { describe, expect, it } from "vitest";
import type { KnowledgeEntry } from "./knowledge.dto";
import { knowledgeFor, matchKnowledge, OTHERS_CHARS, sameQuestion } from "./match-knowledge.lib";

const entry = (id: string, question: string, answer: string): KnowledgeEntry => ({ id, question, answer, isButton: false });
const entries = [
  entry("hours", "مواعيدكم ايه؟ بتفتحوا امتى؟", "من 10 الصبح لـ 10 بالليل ما عدا الجمعة."),
  entry("gift", "بتغلفوا هدايا؟", "أيوه، التغليف بـ 25 جنيه."),
  entry("cats", "الشمع آمن على الحيوانات؟", "أيوه، شمع صويا طبيعي وآمن على القطط والكلاب."),
  entry("damaged", "استلمت المنتج مكسور، أعمل إيه؟", "ابعت لنا صورة على واتساب خلال يومين."),
  entry("wash", "How do I wash the shirts?", "Cold water, inside out."),
];
const found = (text: string) => matchKnowledge(entries, text).map((item) => item.id);

describe("matchKnowledge", () => {
  it.each([
    ["المحل بيفتح الساعة كام؟", "hours"], ["عندكم تغليف هدية؟", "gift"], ["الشمع امن على القطط؟", "cats"], ["وصلتني الشمعة مكسورة", "damaged"], ["can I wash the shirt in hot water?", "wash"],
  ])("%s finds %s first", (text, id) => expect(found(text)[0]).toBe(id));

  it("finds nothing for another question, a greeting or an empty text", () => {
    for (const text of ["عندكم شنطة سودا؟", "عايز حاجة حلوة", "", "؟؟", "السلام عليكم"]) expect(found(text), text).toEqual([]);
  });

  it("gives at most three", () => {
    const many = Array.from({ length: 30 }, (_, i) => entry(String(i), "التغليف", "نعم"));
    expect(matchKnowledge(many, "التغليف بكام")).toHaveLength(3);
  });

  it("knows a question written word for word, in any spelling", () => {
    expect(sameQuestion(entries, " بتغلفوا هدايا ")?.id).toBe("gift");
    expect(sameQuestion(entries, "استلمت المنتج مكسور اعمل ايه")?.id).toBe("damaged");
    expect(sameQuestion(entries, "بتغلفوا هدايا العيد؟")).toBeNull();
    expect(sameQuestion(entries, "؟")).toBeNull();
  });
});

describe("knowledgeFor", () => {
  it("puts what fits first, then the store's other answers, so the AI can match other words and languages", () => {
    const given = knowledgeFor(entries, "عندكم تغليف هدية؟").map(({ id }) => id);
    expect(given[0]).toBe("gift");
    expect([...given].sort()).toEqual(entries.map(({ id }) => id).sort());
    expect(knowledgeFor(entries, "what are your working hours?").map(({ id }) => id)).toContain("hours");
  });

  it("keeps the others within a fixed size, however many the store has", () => {
    const many = Array.from({ length: 500 }, (_, i) => entry(String(i), `سؤال رقم ${i}`, "ا".repeat(200)));
    const given = knowledgeFor(many, "عندكم شنطة سودا؟");
    expect(given.length).toBeGreaterThan(0);
    expect(given.reduce((sum, item) => sum + item.question.length + item.answer.length, 0)).toBeLessThanOrEqual(OTHERS_CHARS);
  });
});
