import { beforeEach, describe, expect, it, vi } from "vitest";
import ar from "../messages/ar.json";
import en from "../messages/en.json";

const loadStorefrontUiWords = vi.hoisted(() => vi.fn<(locale: string) => Promise<Record<string, string>>>(async () => ({})));
vi.mock("@workspace/lib/i18n/storefront-ui/server", () => ({ loadStorefrontUiWords }));

const { loadBaseMessages } = await import("./messages");

beforeEach(() => {
  loadStorefrontUiWords.mockReset();
  loadStorefrontUiWords.mockResolvedValue({});
});

describe("loadBaseMessages", () => {
  it("loads Arabic and English from their own files, untouched, with no UI words read", async () => {
    expect(await loadBaseMessages("ar")).toEqual(ar);
    expect(await loadBaseMessages("en")).toEqual(en);
    expect(loadStorefrontUiWords).not.toHaveBeenCalled();
  });

  it("shows English for a store language whose words aren't ready", async () => {
    expect(await loadBaseMessages("fr")).toEqual(en);
    expect(loadStorefrontUiWords).toHaveBeenCalledWith("fr");
  });

  it("puts the language's msg.* words over English and keeps every other string", async () => {
    loadStorefrontUiWords.mockResolvedValue({
      "msg.cart.shoppingCart": "Panier",
      "msg.checkout.deposit.payNow": "Payer maintenant",
      "section.navCart": "Panier",
      "msg.cart.shoppingCart.extra": "ignored: not an English key",
      "msg.notAKey": "ignored",
    });
    const messages = (await loadBaseMessages("fr")) as unknown as typeof en;
    expect(messages.cart.shoppingCart).toBe("Panier");
    expect(messages.checkout.deposit.payNow).toBe("Payer maintenant");
    expect(messages.common).toEqual(en.common);
    expect(messages).not.toHaveProperty("notAKey");
    expect(messages).not.toHaveProperty("section");
  });

  it("reads no words for a code outside the registry", async () => {
    expect(await loadBaseMessages("xx")).toEqual(en);
    expect(loadStorefrontUiWords).not.toHaveBeenCalled();
  });
});
