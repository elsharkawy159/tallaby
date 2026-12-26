import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { OrderDetail } from "../order-detail.server";
import { buildWhatsAppOrderMessage } from "./arabic-invoice.lib";
import { ArabicInvoice } from "./arabic-invoice";
import { toInvoiceData } from "./invoice-data.lib";

vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "", useSearchParams: () => new URLSearchParams() }));
// The kit's barrel reaches the tables' server parts; the invoice only takes panels from it.
vi.mock("@/components/admin-ui", async () => await import("@/components/admin-ui/panel"));

const address = {
  fullName: "منى السيد", phone: "01012345678", addressLine1: "١ شارع النصر", addressLine2: null, city: "مدينة نصر",
  state: "CAIRO", postalCode: "11511", country: "Egypt",
};
const order = (user: object, shipping: object | null) =>
  ({
    id: "o", orderNumber: "TL-1", status: "pending", paymentStatus: "pending", paymentMethod: "cash_on_delivery",
    subtotal: "100.00", shippingCost: "20.00", discountAmount: "0", totalAmount: "120.00", createdAt: "2026-12-24T10:00:00Z", notes: null,
    orderItems: [{ id: "i", productName: "Mug", variantName: null, quantity: 2, price: "50.00", subtotal: "100.00" }],
    user, userAddress_shippingAddressId: shipping,
  }) as unknown as OrderDetail;
const guest = { fullName: "Guest User", email: "guest_1@temp.local", phone: null, isGuest: true };

describe("toInvoiceData", () => {
  it("names a guest from the delivery address, on the invoice and in the message's phone", () => {
    const data = toInvoiceData(order(guest, address));
    expect(data.customer).toEqual({ fullName: "منى السيد", phone: "01012345678" });
    expect(buildWhatsAppOrderMessage(data)).toContain("01012345678");
    expect(buildWhatsAppOrderMessage(data)).not.toContain("Guest User");
  });

  it("uses a neutral word when there is no real name", () => {
    expect(toInvoiceData(order(guest, null)).customer).toEqual({ fullName: "عميل", phone: null });
    expect(toInvoiceData(order(guest, { ...address, fullName: "Guest User" })).customer.fullName).toBe("عميل");
  });

  it("leaves a registered customer's name and phone as they were", () => {
    const user = { fullName: "Sara Adel", email: "sara@example.com", phone: "01200000000", isGuest: false };
    expect(toInvoiceData(order(user, address)).customer).toEqual({ fullName: "Sara Adel", phone: "01200000000" });
  });
});

describe("the invoice document", () => {
  const html = renderToStaticMarkup(createElement(ArabicInvoice, { data: toInvoiceData(order(guest, address)) }));
  const invoice = html.slice(html.lastIndexOf("<div", html.indexOf('id="external-order-invoice"')));

  it("is light in every theme: its own text colour, and nothing that follows the theme", () => {
    const root = invoice.slice(0, invoice.indexOf(">"));
    for (const name of ["bg-white", "text-[#333333]", "[color-scheme:light]"]) expect(root).toContain(name);
    expect(invoice).not.toMatch(/dark:|(?:bg|text|border)-(?:background|foreground|card|muted|primary|accent|success|destructive|border)\b/);
  });
});
