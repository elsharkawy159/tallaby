import { describe, expect, it } from "vitest";
import {
  isUsableUiTranslation,
  messageSkeleton,
  planUiBatches,
  UI_BATCH_MAX_CHARS,
  UI_BATCH_MAX_KEYS,
  UI_BATCH_MAX_OUTPUT_TOKENS,
  uiBatchMaxOutputTokens,
  uiBatchRequest,
  uiBatchSchema,
  uiFillErrorText,
  uiRefId,
  uiSourceHash,
  uiSourceSetHash,
} from "./storefront-ui-fill.lib";

describe("hashes and ref id", () => {
  it("hashes the English text, and the set changes with any key or text", () => {
    expect(uiSourceHash("Cart")).toMatch(/^[0-9a-f]{64}$/);
    const set = uiSourceSetHash({ a: "1", b: "2" });
    expect(uiSourceSetHash({ b: "2", a: "1" })).toBe(set);
    expect(uiSourceSetHash({ a: "1", b: "3" })).not.toBe(set);
    expect(uiSourceSetHash({ a: "1" })).not.toBe(set);
  });

  it("makes one fixed uuid per language for ai_usage_logs.ref_id", () => {
    const id = uiRefId("fr");
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(uiRefId("fr")).toBe(id);
    expect(uiRefId("de")).not.toBe(id);
  });
});

describe("planUiBatches", () => {
  it("keeps every batch under the character and key limits, in key order", () => {
    const items = Array.from({ length: 300 }, (_, i) => ({ key: `k${String(i).padStart(3, "0")}`, text: "x".repeat(40) }));
    const batches = planUiBatches([...items].reverse());
    expect(batches.flat().map((item) => item.key)).toEqual(items.map((item) => item.key));
    for (const batch of batches) {
      expect(batch.length).toBeLessThanOrEqual(UI_BATCH_MAX_KEYS);
      expect(batch.reduce((sum, item) => sum + item.key.length + item.text.length, 0)).toBeLessThanOrEqual(UI_BATCH_MAX_CHARS);
    }
    expect(planUiBatches([])).toEqual([]);
  });

  it("sends a single string longer than a batch on its own", () => {
    const batches = planUiBatches([{ key: "a", text: "x".repeat(7000) }, { key: "b", text: "y" }]);
    expect(batches.map((batch) => batch.length)).toEqual([1, 1]);
  });
});

describe("request, schema and output cap", () => {
  it("numbers items with short ids and names the language", () => {
    const text = uiBatchRequest("French", "fr", [{ key: "msg.cart.title", text: "Cart" }]);
    expect(text).toContain("Target language: French (fr).");
    expect(text).toContain('{"id":"k1","key":"msg.cart.title","text":"Cart"}');
  });

  it("asks for exactly the ids sent", () => {
    const schema = uiBatchSchema(2);
    expect(schema.safeParse({ k1: "a", k2: "b" }).success).toBe(true);
    expect(schema.safeParse({ k1: "a" }).success).toBe(false);
  });

  it("caps output by size", () => {
    expect(uiBatchMaxOutputTokens([{ key: "a", text: "Cart" }])).toBeLessThan(1000);
    expect(uiBatchMaxOutputTokens([{ key: "a", text: "x".repeat(8000) }])).toBe(UI_BATCH_MAX_OUTPUT_TOKENS);
  });
});

describe("isUsableUiTranslation", () => {
  it("accepts a plain translation and one that keeps placeholders, tags and ICU", () => {
    expect(isUsableUiTranslation("Add to cart", "Ajouter au panier")).toBe(true);
    expect(isUsableUiTranslation("Hello {name}", "Bonjour {name}")).toBe(true);
    expect(isUsableUiTranslation("Read <link>terms</link>", "Lire les <link>conditions</link>")).toBe(true);
    expect(
      isUsableUiTranslation("{count, plural, =0 {no items} =1 {# item} other {# items}}", "{count, plural, =0 {aucun article} =1 {# article} other {# articles}}"),
    ).toBe(true);
  });

  it("allows extra plural categories the language needs", () => {
    expect(
      isUsableUiTranslation("{count, plural, one {# item} other {# items}}", "{count, plural, one {# x} few {# y} many {# z} other {# w}}"),
    ).toBe(true);
    expect(isUsableUiTranslation("{count, plural, one {# item} other {# items}}", "{count, plural, one {# x} lots {# y} other {# w}}")).toBe(false);
  });

  it("rejects lost, renamed or translated placeholders and broken ICU", () => {
    expect(isUsableUiTranslation("Hello {name}", "Bonjour")).toBe(false);
    expect(isUsableUiTranslation("Hello {name}", "Bonjour {nom}")).toBe(false);
    expect(isUsableUiTranslation("Hello {name}", "Bonjour {name")).toBe(false);
    expect(isUsableUiTranslation("{count, plural, one {# item} other {# items}}", "{nombre, plural, one {# article} other {# articles}}")).toBe(false);
    expect(isUsableUiTranslation("{count, plural, one {# item} other {# items}}", "{count, pluriel, one {# article} other {# articles}}")).toBe(false);
    expect(isUsableUiTranslation("{count, plural, one {# item} other {# items}}", "{count, plural, other {articles}}")).toBe(false);
    expect(isUsableUiTranslation("{g, select, male {He} other {They}}", "{g, select, homme {Il} other {Ils}}")).toBe(false);
  });

  it("rejects lost tags, brand names, empty and non-string answers", () => {
    expect(isUsableUiTranslation("Read <b>this</b>", "Lire ceci")).toBe(false);
    expect(isUsableUiTranslation("Pay with InstaPay", "Payer avec Instapé")).toBe(false);
    expect(isUsableUiTranslation("Cart", "  ")).toBe(false);
    expect(isUsableUiTranslation("Cart", undefined)).toBe(false);
    expect(isUsableUiTranslation("Cart", "x".repeat(4001))).toBe(false);
  });

  it("reads the skeleton of a nested select inside a plural", () => {
    expect(messageSkeleton("{n, plural, one {{g, select, a {# x} other {y}}} other {z}}")).toMatchObject({
      args: ["n:plural", "g:select"],
      hashes: 1,
    });
    expect(messageSkeleton("unbalanced }")).toBeNull();
  });
});

describe("uiFillErrorText", () => {
  it("hides keys and caps the length", () => {
    const text = uiFillErrorText(new Error(`bad key=AIzaSECRET ${"x".repeat(600)}`));
    expect(text).not.toContain("AIzaSECRET");
    expect(text.length).toBeLessThanOrEqual(500);
  });
});
