import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlanPricingProvider } from "./plan-pricing.client";
import { Money, VisitorPricesProvider } from "./visitor-prices.client";
import { withPrices } from "./with-prices";

const rates = { EGP: 50, USD: 1, SAR: 3.75 };
const table = { locale: "ar", rates, labels: { EGP: "EGP", USD: "USD" } };

describe("withPrices", () => {
  it("fills price tokens from the provider, EGP on an Arabic page's server render", () => {
    const html = renderToStaticMarkup(<VisitorPricesProvider table={table}>{withPrices("{orderFee} per order, {pro} a month")}</VisitorPricesProvider>);
    expect(html).toBe("≈ ⁦1.50⁩ جنيه per order, ⁦29⁩ دولار a month");
  });

  it("shows Growth and Pro at the hand-set price of the plan currency, USD until the visitor is known", () => {
    const html = renderToStaticMarkup(
      <PlanPricingProvider>
        <VisitorPricesProvider table={{ ...table, locale: "en" }}>{withPrices("{growth} / {pro}")}</VisitorPricesProvider>
      </PlanPricingProvider>,
    );
    expect(html).toBe("$10 / $29");
  });

  it("wraps the text around tokens and leaves other braces alone", () => {
    const html = renderToStaticMarkup(
      <VisitorPricesProvider table={table}>{withPrices("a {orderFee} b {other}", (part) => <i>{part}</i>)}</VisitorPricesProvider>,
    );
    expect(html).toBe("<i>a </i>≈ ⁦1.50⁩ جنيه<i> b {other}</i>");
  });

  it("renders EGP on an English page's server render too: only the visitor's location picks the currency", () => {
    const en = { locale: "en", rates, labels: { EGP: "EGP", USD: "USD" } };
    const html = renderToStaticMarkup(<VisitorPricesProvider table={en}>{withPrices("{orderFee} per order, {pro} a month")}</VisitorPricesProvider>);
    expect(html).toContain("EGP");
    expect(html).not.toContain("USD");
    expect(renderToStaticMarkup(<VisitorPricesProvider table={en}><Money cents={1240} /></VisitorPricesProvider>)).toContain("EGP");
  });

  it("is the wrapped text alone without tokens", () => {
    expect(renderToStaticMarkup(<>{withPrices("plain", (part) => <b>{part}</b>)}</>)).toBe("<b>plain</b>");
  });
});
