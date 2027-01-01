import { expect, it } from "vitest";
import { priceText } from "./price-text.lib";

it("writes a price in the website's own currency", () => {
  expect([priceText(1250.5, "EGP", "ar"), priceText(99, "GBP", "en"), priceText(1200, null, "en")]).toEqual(["1,250.5 جنيه", "99 GBP", "1,200"]);
});
