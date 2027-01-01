import { expect, it } from "vitest";
import { sortMessage } from "../facts/sort-message.lib";
import { FRESH_QUESTIONS, QUESTIONS } from "./questions.data";
import { STORES } from "./stores.data";

it("is 100 questions, mostly Egyptian Arabic 15 tricks and 10 follow-ups", () => {
  expect(QUESTIONS).toHaveLength(100);
  expect(new Set(QUESTIONS.map((question) => question.store + question.text)).size).toBe(100);
  expect(QUESTIONS.filter((question) => /[ء-ي]/.test(question.text)).length).toBeGreaterThanOrEqual(75);
  expect(QUESTIONS.filter((question) => question.group === "trick")).toHaveLength(15);
  expect(QUESTIONS.filter((question) => question.history).length).toBeGreaterThanOrEqual(10);
});

it("asks nothing code answers for free, and names only products that exist", () => {
  for (const question of [...QUESTIONS, ...FRESH_QUESTIONS]) {
    expect(sortMessage(question.text), question.text).toBeNull();
    const keys = new Set(STORES[question.store].products.map((product) => product.key));
    for (const key of [...(question.show ?? []), ...(question.hide ?? []), ...(question.recent ?? [])]) expect(keys.has(key), `${question.text}: ${key}`).toBe(true);
  }
});
