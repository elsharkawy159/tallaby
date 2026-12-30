import { describe, expect, it } from "vitest";
import { atDay, clearErrors, focusFields, openErrors } from "./form-errors.lib";
import { emptyForm } from "./sales-form.lib";
import { COPY } from "./sales.copy";

const form = emptyForm("2027-01-10");
const all = { plan: true, reason: true };

describe("a mistake goes away", () => {
  it("when its field is edited, and the weights' total with any weight", () => {
    expect(clearErrors({ name: "x", email: "y" }, ["name"])).toEqual({ email: "y" });
    expect(clearErrors({ weights: "x", maxBonus: "y" }, ["payingWeight"])).toEqual({ maxBonus: "y" });
  });
  it("when the target it was about is turned on", () => {
    expect(clearErrors({ registeredUnlockMin: "off", extraKey: "off", name: "x" }, ["payingOn"])).toEqual({ name: "x" });
  });
  it("when its field is no longer shown", () => {
    expect(openErrors({ payingTarget: "x", name: "y" }, { ...form, payingOn: false }, all)).toEqual({ name: "y" });
    expect(openErrors({ extraAmount: "x", registeredUnlockMin: "x" }, { ...form, extraOn: false, registeredUnlockOn: false }, all)).toEqual({});
    expect(openErrors({ maxBonus: "x", salary: "x", notes: "x", weights: "x", joinedOn: "y" }, form, { plan: false, reason: true })).toEqual({ joinedOn: "y" });
    expect(openErrors({ reason: "x", salary: "y" }, form, { plan: true, reason: false })).toEqual({ salary: "y" });
  });
  it("and the others stay", () => {
    const errors = { name: "x", payingTarget: "x", weights: "x", extraAmount: "x", reason: "x" };
    expect(openErrors(errors, { ...form, extraOn: true }, all)).toEqual(errors);
  });
});

it("the weights lead to a target's switch when both targets are off", () => {
  expect(focusFields("weights")).toEqual(["registeredWeight", "payingWeight", "registeredOn"]);
  expect(focusFields("email")).toEqual(["email"]);
});

it("a refused step is never silent: at the day only when the dialog asks for one", () => {
  expect(atDay("future_date", true)).toBe(true);
  expect(atDay("future_date", false)).toBe(false);
  expect(atDay("changed", true)).toBe(false);
});

it("nothing says that a link or a sign-in works before the team opens", () => {
  const { pause, resume, invite } = COPY.actions;
  for (const text of [pause.text, resume.text, invite.done, invite.text("x@example.test")]) expect(text).not.toMatch(/keeps working|sign in again|get their pages back/i);
  for (const text of [pause.text, resume.text]) expect(text).toMatch(/link and merchants stay as they are/i);
});
