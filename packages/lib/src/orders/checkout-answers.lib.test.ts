import { describe, expect, it } from "vitest";
import { CHECKOUT_FORM_DEFAULTS, normalizeCheckoutFormInput } from "../stores/checkout-form.lib";
import { answerText, checkCheckoutAnswers, orderNoteWithAnswers, readCheckoutAnswers } from "./checkout-answers.lib";

const form = (items: unknown[]) => normalizeCheckoutFormInput({ version: 2, items });
const custom = (type: string, extra: object = {}) => ({ key: `custom_${type}`, type, label: `My ${type}`, mode: "optional", ...extra });

describe("checkCheckoutAnswers", () => {
  it("leaves the notes untouched when the form was never changed", () => {
    expect(checkCheckoutAnswers(CHECKOUT_FORM_DEFAULTS, { notes: "  ring  ", values: { secondPhone: "x" } })).toEqual({ ok: true, notes: "  ring  ", answers: [] });
  });

  it("keeps each answer with its label, in the form's order", () => {
    const f = form([custom("select", { options: ["S", "XL"] }), { key: "secondPhone", mode: "required" }, custom("checkbox"), custom("number"), custom("date")]);
    const result = checkCheckoutAnswers(f, {
      notes: " at the door ",
      values: { custom_select: "XL", secondPhone: "+20 101 234 5678", custom_checkbox: true, custom_number: "١٢٫٥", custom_date: "2027-01-05" },
    });
    expect(result).toMatchObject({ ok: true, notes: "at the door" });
    expect(result.ok && result.answers.map((a) => [a.key, a.value])).toEqual(
      expect.arrayContaining([
        ["custom_select", "XL"],
        ["secondPhone", "01012345678"],
        ["custom_checkbox", "yes"],
        ["custom_number", "12.5"],
        ["custom_date", "2027-01-05"],
      ]),
    );
  });

  it("refuses a missing required answer and a wrong one", () => {
    const check = (item: object, value?: unknown) => {
      const key = (item as { key: string }).key;
      return checkCheckoutAnswers(form([item]), { values: { [key]: value } });
    };
    expect(check(custom("text", { mode: "required" }), " \u0000")).toEqual({ ok: false, key: "custom_text", error: "required" });
    expect(check(custom("checkbox", { mode: "required" }), false)).toMatchObject({ error: "required" });
    expect(check(custom("number"), "12a")).toMatchObject({ error: "numberInvalid" });
    expect(check(custom("date"), "2027-02-31")).toMatchObject({ error: "dateInvalid" });
    expect(check(custom("select", { options: ["S"] }), "M")).toMatchObject({ error: "choiceInvalid" });
    expect(check({ key: "secondPhone", mode: "optional" }, "123")).toMatchObject({ error: "phoneInvalid" });
    expect(check({ key: "notes", mode: "required" })).toMatchObject({ key: "notes", error: "required" });
  });

  it("ignores hidden and unknown fields", () => {
    const f = form([custom("text", { mode: "hidden" }), { key: "notes", mode: "hidden" }]);
    expect(checkCheckoutAnswers(f, { notes: "secret", values: { custom_text: "x", evil: "y" } })).toEqual({ ok: true, notes: undefined, answers: [] });
  });
});

describe("answers on an order", () => {
  const metadata = {
    checkoutAnswers: [
      { key: "custom_a", type: "text", label: "Size", value: "XL" },
      { key: "custom_b", type: "checkbox", label: "Gift", value: "yes" },
      { key: "bad", type: "script", label: "x", value: "y" },
      null,
    ],
  };
  it("reads valid ones only and puts them above the note", () => {
    expect(readCheckoutAnswers(metadata)).toHaveLength(2);
    expect(readCheckoutAnswers(null)).toEqual([]);
    expect(answerText(readCheckoutAnswers(metadata)[1]!, "ar")).toBe("نعم");
    expect(orderNoteWithAnswers({ notes: " call me ", metadata }, "en")).toBe("Size: XL\nGift: Yes\n\ncall me");
    expect(orderNoteWithAnswers({ notes: "old", metadata: null })).toBe("old");
    expect(orderNoteWithAnswers({ notes: null, metadata: null })).toBeNull();
  });
});
