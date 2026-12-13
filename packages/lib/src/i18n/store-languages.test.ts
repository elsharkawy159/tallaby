import { describe, expect, it } from "vitest";
import * as registry from "@workspace/store-sections/store-languages";
import * as storeLanguages from "./store-languages";

describe("@workspace/lib/i18n/store-languages", () => {
  it("re-exports the store-sections registry unchanged", () => {
    expect(storeLanguages.STORE_LANGUAGE_CODES).toBe(registry.STORE_LANGUAGE_CODES);
    expect(storeLanguages.fallbackChain).toBe(registry.fallbackChain);
    expect(Object.keys(storeLanguages).sort()).toEqual(Object.keys(registry).sort());
  });
});
