import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { OrderShippedEmail, type OrderShippedEmailProps } from "./OrderShippedEmail.js";

const props: OrderShippedEmailProps = {
  locale: "en",
  customer: { name: "Mona", email: "mona@example.com" },
  orderNumber: "TL-1042",
  items: [{ name: "Linen shirt", quantity: 1 }],
  shippingAddress: { fullName: "Mona", lines: ["12 Tahrir St", "Dokki shop"], phone: "01001234567" },
  links: { trackOrder: "https://nour.mytallaby.com/orders/1" },
};

describe("order shipped email", () => {
  it("says the courier has a delivery order", async () => {
    const out = await render(createElement(OrderShippedEmail, props));
    expect(out).toContain("Your order is on its way");
    expect(out).toContain("Shipping address");
  });

  it("says a pickup order is ready, with the place and nothing about a courier (F-194)", async () => {
    const out = await render(createElement(OrderShippedEmail, { ...props, pickup: true }));
    expect(out).toContain("Your order is ready");
    expect(out).toContain("Pickup place");
    expect(out).toContain("12 Tahrir St");
    expect(out).not.toMatch(/courier|shipment|on its way|Shipping address/i);
    expect(await render(createElement(OrderShippedEmail, { ...props, locale: "ar", pickup: true }))).toContain("طلبك جاهز");
  });
});
