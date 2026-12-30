import { describe, expect, it } from "vitest";
import { fillMessage, messageSchema, messageStatus, SAMPLE_VALUES, templateSchema, unknownWords, wordsLeft, type MessageInput, type TemplateInput } from "./messages.lib";

const values = { ...SAMPLE_VALUES.en, interview_day: null };
const template = (over: Partial<TemplateInput> = {}): TemplateInput => ({ channel: "email", category: "other", name: "Hello", departmentId: null, jobId: null, subject: { ar: "", en: "About {job}" }, body: { ar: "", en: "Hi {first_name}" }, ...over });
const message = (over: Partial<MessageInput> = {}): MessageInput => ({ id: "5e0b0a8c-9a55-4f0c-8f3a-0c4f8e2b7a11", channel: "email", locale: "en", subject: "Hi", body: "Hello", template: null, ...over });
const takes = (over: Partial<TemplateInput>) => templateSchema.safeParse(template(over)).success;
const sends = (over: Partial<MessageInput>) => messageSchema.safeParse(message(over)).success;

describe("words in braces", () => {
  it("names the ones that aren't on the list, and a brace left alone", () => {
    expect(unknownWords("{first_name} {salary} {{job}} {constructor}")).toEqual(["{salary}", "{constructor}", "{", "}"]);
    expect(unknownWords("{first_name}, {job}")).toEqual([]);
  });

  it("puts values in, and leaves a word without one", () => {
    expect(fillMessage("{first_name}: {interview_day} {interview_time}", values)).toBe("Sara: {interview_day} 2:00 pm");
    expect(wordsLeft("Sara: {interview_day} {interview_day} {other}")).toEqual(["interview_day"]);
  });

  it("never reads a value again, whatever a person called themselves", () => {
    expect(fillMessage("Hi {first_name}", { ...values, first_name: "{recruiter}$&" })).toBe("Hi recruiter$&");
  });
});

describe("a template", () => {
  it("needs whole texts: a subject with each email, none for WhatsApp", () => {
    expect(takes({})).toBe(true);
    expect(takes({ subject: { ar: "عنوان", en: "About" } })).toBe(false);
    expect(takes({ subject: { ar: "", en: "" } })).toBe(false);
    expect(takes({ body: { ar: " ", en: "\n" }, subject: { ar: "", en: "" } })).toBe(false);
    expect(takes({ channel: "whatsapp" })).toBe(false);
    expect(takes({ channel: "whatsapp", subject: { ar: "", en: "" } })).toBe(true);
    expect(takes({ channel: "whatsapp", subject: { ar: "", en: "" }, body: { ar: "", en: "x".repeat(1501) } })).toBe(false);
  });

  it("refuses unknown words, a subject of two lines, and two places at once", () => {
    expect(takes({ body: { ar: "", en: "{salary}" } })).toBe(false);
    expect(takes({ subject: { ar: "", en: "a\nBcc: b" } })).toBe(false);
    const id = "5e0b0a8c-9a55-4f0c-8f3a-0c4f8e2b7a11";
    expect(takes({ jobId: id })).toBe(true);
    expect(takes({ jobId: id, departmentId: id })).toBe(false);
  });
});

describe("a message", () => {
  it("goes only when nothing is left to fill in", () => {
    expect(sends({})).toBe(true);
    expect(sends({ body: "On {interview_day}" })).toBe(false);
    expect(sends({ subject: "{job}" })).toBe(false);
    expect(sends({ body: "I wrote {this} myself" })).toBe(true);
  });

  it("has a subject by email only, on one line", () => {
    expect(sends({ subject: "" })).toBe(false);
    expect(sends({ subject: "a\r\nBcc: b" })).toBe(false);
    expect(sends({ channel: "whatsapp" })).toBe(false);
    expect(sends({ channel: "whatsapp", subject: "" })).toBe(true);
  });

  it("is delivered only when the provider says so", () => {
    const status = (over: object) => messageStatus({ channel: "email", delivery: null, sent: false, gaveUp: false, ...over });
    expect(status({})).toBe("waiting");
    expect(status({ delivery: "claimed" })).toBe("waiting");
    expect(status({ sent: true })).toBe("sent");
    expect(status({ sent: true, delivery: "bounced" })).toBe("bounced");
    expect(status({ sent: true, delivery: "delivered" })).toBe("delivered");
    expect(status({ gaveUp: true })).toBe("failed");
    expect(status({ channel: "whatsapp", delivery: "delivered" })).toBe("opened");
  });
});
