import { describe, expect, it } from "vitest";
import bundle from "./docs-bundle.generated.json";
import { prepareDocsSearch, searchDocs } from "./docs-search.lib";

/** What people type in the search of docs.tallaby.com, over the real pages. */
const index = (locale: "ar" | "en") =>
  prepareDocsSearch(bundle.pages[locale].map((page) => ({ code: "", ...page, text: page.body.slice(0, 1200) })));
const INDEXES = { ar: index("ar"), en: index("en") };

describe("the docs search finds the page people mean", () => {
  it.each([
    ["ar", "/payments/plans", ["الأسعار", "اسعار", "الباقات", "باقات", "بكام", "طلبي بكام؟", "السعر كام", "الاشتراك", "pricing"]],
    ["ar", "/start/what-is-tallaby", ["ايه هو طلبي", "ما هو طلبي؟", "طلبي"]],
    ["ar", "/start/create-your-store", ["ازاي اعمل متجر"]],
    ["ar", "/start/custom-domain", ["دومين", "ربط الدومين"]],
    ["ar", "/orders/manage-orders", ["اوردر", "الأوردرات"]],
    ["ar", "/orders/shipping", ["شحن", "بكام التوصيل"]],
    ["ar", "/orders/missed-orders", ["سلة متروكة"]],
    ["ar", "/orders/returns-and-cancellations", ["مرتجع"]],
    ["ar", "/payments/wallet", ["شحن الرصيد"]],
    ["ar", "/payments/card-gateways", ["فيزا"]],
    ["ar", "/payments/tallaby-pay", ["سحب الفلوس", "فلوسي"]],
    ["ar", "/marketing/coupons", ["كود خصم"]],
    ["ar", "/design/design-system", ["لوجو", "تغيير اللون"]],
    ["ar", "/settings/staff", ["موظفين"]],
    ["ar", "/settings/help-and-ideas", ["خدمة العملاء"]],
    ["ar", "/settings/affiliate-program", ["شركاء", "افلييت"]],
    ["ar", "/products/categories", ["تصنيفات"]],
    ["ar", "/products/import-products", ["شوبيفاي"]],
    ["en", "/payments/plans", ["pricing", "price", "how much", "how much is Tallaby?", "cost", "plans", "subscription"]],
    ["en", "/start/what-is-tallaby", ["what is tallaby", "tallaby"]],
    ["en", "/payments/payment-methods", ["cod", "cash on delivery"]],
    ["en", "/settings/staff", ["staff", "permissions"]],
    ["en", "/orders/missed-orders", ["abandoned cart"]],
    ["en", "/marketing/coupons", ["promo code"]],
    ["en", "/products/import-products", ["shopify"]],
  ] as const)("%s %s", (locale, path, queries) => {
    for (const query of queries) expect(searchDocs(INDEXES[locale], query)[0]?.path, query).toBe(path);
  });
});
