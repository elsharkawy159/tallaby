import { describe, expect, it } from "vitest";
import { deepMergeMessages, nestStorefrontWords } from "./merge-messages.lib";

describe("deepMergeMessages", () => {
  it("adds to a namespace and keeps its other keys", () => {
    expect(deepMergeMessages({ nav: { a: "1", b: "2" }, other: { c: "3" } }, { nav: { b: "x", d: "4" } })).toEqual({
      nav: { a: "1", b: "x", d: "4" },
      other: { c: "3" },
    });
  });

  it("merges nested keys and doesn't change its inputs", () => {
    const base = { a: { b: { c: "1" } } };
    expect(deepMergeMessages(base, { a: { b: { d: "2" } } })).toEqual({ a: { b: { c: "1", d: "2" } } });
    expect(base).toEqual({ a: { b: { c: "1" } } });
  });

  it("returns the base unchanged for an empty file", () => {
    expect(deepMergeMessages({ a: "1" }, {})).toEqual({ a: "1" });
  });
});

describe("nestStorefrontWords", () => {
  const base = { cart: { title: "Cart", count: "{n} items" }, other: "x" };

  it("nests msg.* words whose key is an English string", () => {
    expect(nestStorefrontWords(base, { "msg.cart.title": "Panier", "msg.other": "y" })).toEqual({ cart: { title: "Panier" }, other: "y" });
  });

  it("drops non-message keys, unknown keys, namespaces and empty words", () => {
    expect(
      nestStorefrontWords(base, {
        "section.navCart": "Panier",
        "msg.cart": "not a string in English",
        "msg.cart.title.deeper": "no",
        "msg.missing.key": "no",
        "msg.cart.count": "",
      }),
    ).toEqual({});
  });
});
