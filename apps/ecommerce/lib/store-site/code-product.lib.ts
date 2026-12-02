/**
 * What an `add-to-cart` or `buy-now` button of a code section does next
 * (ROADMAP F-119b, code-blocks design §3.3). Pure; the button is in
 * `code-actions.client.tsx` and the product comes from `actions/code-product.ts`.
 */

/** A product of the request host's store, as its cards know it (`toProductSummaries`). */
export type CodeProduct = {
  /** `/products/<slug>` in the page's language, without a language prefix. */
  href: string;
  /** A variant, a minimum above 1 or a required customer field: only its page can add it. */
  needsChoice: boolean;
  inStock: boolean;
};

export type CodeProductStep = "unavailable" | "product-page" | "out-of-stock" | "checkout" | "add";

export function codeProductStep(product: CodeProduct | null, action: "add-to-cart" | "buy-now", inCart: boolean): CodeProductStep {
  // Not a product this store shows.
  if (!product) return "unavailable";
  // Before the stock: the product's own count can be 0 while its variants have some, and its page says so.
  if (product.needsChoice) return "product-page";
  // Already in the cart: "Buy now" goes on to checkout without adding another, as on the product page.
  if (action === "buy-now" && inCart) return "checkout";
  return product.inStock ? "add" : "out-of-stock";
}

const normalPath = (path: string) => {
  const plain = path.replace(/\/+$/, "");
  try {
    return decodeURI(plain);
  } catch {
    return plain;
  }
};

/** The same page, whether or not its (Arabic) slug is percent-encoded. */
export function isSamePath(a: string, b: string): boolean {
  return normalPath(a) === normalPath(b);
}
