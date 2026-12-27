import { describe, expect, it } from "vitest";
import { FREELANCER_CATEGORIES, FREELANCER_CHANNELS, FREELANCER_CURRENCIES } from "@workspace/lib/freelancers";
import ar from "./ar.json";
import en from "./en.json";

/** Every string by its path, so an empty or missing one names itself. */
const flat = (value: unknown, path = ""): [string, string][] =>
  typeof value === "string" ? [[path, value]] : Object.entries(value as object).flatMap(([key, child]) => flat(child, path ? `${path}.${key}` : key));

const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\w+)[,}]/g)].map((match) => match[1]))].sort();

describe("messages", () => {
  const arabic = new Map(flat(ar));
  const english = new Map(flat(en));

  it("has the same strings in both languages, none empty", () => {
    expect([...arabic.keys()].sort()).toEqual([...english.keys()].sort());
    expect([...arabic, ...english].filter(([, text]) => !text.trim())).toEqual([]);
  });

  it("uses the same placeholders in both languages", () => {
    const different = [...arabic].filter(([key, text]) => JSON.stringify(placeholders(text)) !== JSON.stringify(placeholders(english.get(key) ?? "")));
    expect(different.map(([key]) => key)).toEqual([]);
  });

  it.each([
    ["Arabic", ar],
    ["English", en],
  ])("names every category, currency and contact way in %s", (_, messages) => {
    expect(Object.keys(messages.categories)).toEqual([...FREELANCER_CATEGORIES]);
    expect(Object.keys(messages.currencies)).toEqual([...FREELANCER_CURRENCIES]);
    expect(Object.keys(messages.channels)).toEqual([...FREELANCER_CHANNELS]);
  });
});
