import { describe, expect, it } from "vitest";
import { cleanAgentReply } from "./model-output";
import { historyText } from "./prompt.lib";
import { stripReplyGreeting } from "./reply-text";

describe("stripReplyGreeting", () => {
  it.each([
    ["أهلاً بك! غيّرت الصورة.", "غيّرت الصورة."],
    ["أهلا بيك، غيّرت العنوان.", "غيّرت العنوان."],
    ["أهلًا وسهلًا بك يا فندم! 👋 تم.", "تم."],
    ["مرحباً! أهلاً بك! تم التغيير.", "تم التغيير."],
    ["يا هلا! تم.", "تم."],
    ["السلام عليكم، تم.", "تم."],
    ["Hi there! Done.", "Done."],
    ["Hello! 😊 I changed the title.", "I changed the title."],
    ["Hey Omar, done.", "done."],
    ["Welcome back! Done.", "Done."],
  ])("%s", (from, to) => expect(stripReplyGreeting(from)).toBe(to));

  it.each(["غيّرت العنوان إلى «أهلاً بك!».", "Welcome banner updated.", "أهلاً بك!", "Hello!", "High contrast now, easier to read.", "", "أهلاً بك في عالم العطور صار عنوان الصفحة."])("keeps %s", (text) =>
    expect(stripReplyGreeting(text)).toBe(text),
  );

  it("while the reply streams: nothing until it can't be a greeting, then only growth", () => {
    for (const full of ["أهلاً بك! عشان تغيّر الصورة اختار واحدة.", "Hi there! I changed the title, and it reads better.", "غيّرت الصورة.", "Welcome banner updated with a much shorter title.", "يا ريت تختار صورة من دول."]) {
      let shown = "";
      for (let i = 1; i <= full.length; i += 1) {
        const next = stripReplyGreeting(full.slice(0, i), { partial: true });
        if (!next) continue;
        expect(next.startsWith(shown), `${full} @${i}: ${next}`).toBe(true);
        shown = next;
      }
      expect(shown).toBe(stripReplyGreeting(full));
    }
  });

  it("is off the final reply, and off the model's own turns in the recent chat only", () => {
    expect(cleanAgentReply("أهلاً بك! تم.")).toBe("تم.");
    const text = historyText([{ role: "user", text: "أهلاً! غيّر الصورة" }, { role: "assistant", text: "أهلاً بك! اختار صورة." }]);
    expect(text).toContain('Seller: "أهلاً! غيّر الصورة"');
    expect(text).toContain('You: "اختار صورة."');
  });
});
