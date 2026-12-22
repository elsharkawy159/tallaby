import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlanPricingProvider } from "./plan-pricing.client";
import { VisitorPricesProvider } from "./visitor-prices.client";
import { withPrices } from "./with-prices";

const table = { locale: "ar", rate: 50 };

describe("withPrices", () => {
  it("fills our price tokens in exact EGP, the same for every visitor", () => {
    const html = renderToStaticMarkup(<VisitorPricesProvider table={table}>{withPrices("{orderFee} per order, {pro} a month")}</VisitorPricesProvider>);
    expect(html).toBe("⁦2⁩ جنيه per order, ⁦1,499⁩ جنيه a month");
  });

  it("shows Basic and Pro in EGP on an English page too", () => {
    const html = renderToStaticMarkup(
      <PlanPricingProvider>
        <VisitorPricesProvider table={{ ...table, locale: "en" }}>{withPrices("{basic} / {pro}")}</VisitorPricesProvider>
      </PlanPricingProvider>,
    );
    expect(html).toBe("499 EGP / 1,499 EGP");
  });

  it("wraps the text around tokens and leaves other braces alone", () => {
    const html = renderToStaticMarkup(
      <VisitorPricesProvider table={table}>{withPrices("a {orderFee} b {other}", (part) => <i>{part}</i>)}</VisitorPricesProvider>,
    );
    expect(html).toBe("<i>a </i>⁦2⁩ جنيه<i> b {other}</i>");
  });

  it("converts only a competitor's USD price, as ≈ EGP at the rate", () => {
    const html = renderToStaticMarkup(<VisitorPricesProvider table={{ locale: "en", rate: 50 }}>{withPrices("{shopifyBasic} vs {orderFee}")}</VisitorPricesProvider>);
    expect(html).toBe("≈ 1,350 EGP vs 2 EGP");
  });

  it("is the wrapped text alone without tokens", () => {
    expect(renderToStaticMarkup(<>{withPrices("plain", (part) => <b>{part}</b>)}</>)).toBe("<b>plain</b>");
  });
});
