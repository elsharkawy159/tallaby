import { describe, expect, it } from "vitest";
import { codeProductStep, isSamePath, type CodeProduct } from "./code-product.lib";

const product = (over: Partial<CodeProduct> = {}): CodeProduct => ({ href: "/products/mug", needsChoice: false, inStock: true, ...over });

describe("codeProductStep", () => {
  it("adds a simple product", () => {
    expect(codeProductStep(product(), "add-to-cart", false)).toBe("add");
    expect(codeProductStep(product(), "add-to-cart", true)).toBe("add");
    expect(codeProductStep(product(), "buy-now", false)).toBe("add");
  });

  it("opens the page of a product that needs a choice, even when its own stock is 0 or it is in the cart", () => {
    for (const action of ["add-to-cart", "buy-now"] as const) {
      expect(codeProductStep(product({ needsChoice: true, inStock: false }), action, true)).toBe("product-page");
    }
  });

  it("says so when it is sold out or not this store's", () => {
    expect(codeProductStep(product({ inStock: false }), "add-to-cart", false)).toBe("out-of-stock");
    expect(codeProductStep(product({ inStock: false }), "buy-now", false)).toBe("out-of-stock");
    expect(codeProductStep(null, "buy-now", true)).toBe("unavailable");
  });

  it("buys what is already in the cart without adding another", () => {
    expect(codeProductStep(product(), "buy-now", true)).toBe("checkout");
  });
});

describe("isSamePath", () => {
  it("compares encoded and plain slugs", () => {
    expect(isSamePath("/products/%D9%85%D8%AC", "/products/مج")).toBe(true);
    expect(isSamePath("/products/mug/", "/products/mug")).toBe(true);
    expect(isSamePath("/products/mug", "/products/mug-2")).toBe(false);
    expect(isSamePath("/products/%E0%A4%A", "/products/x")).toBe(false);
  });
});
