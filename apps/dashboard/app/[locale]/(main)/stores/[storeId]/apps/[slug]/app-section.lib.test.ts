import { describe, expect, it } from "vitest";
import { getApp, type AppId } from "@workspace/apps";
import { appSection } from "./app-section.lib";

const S = "22222222-2222-4222-8222-222222222222";
const sectionOf = (id: AppId) => appSection(getApp(id)!, S);

describe("appSection", () => {
  it("puts shipping carriers under Delivery prices and gateways under Payments", () => {
    expect(sectionOf("bosta")).toEqual({ page: "delivery", href: `/stores/${S}/settings/delivery` });
    expect(sectionOf("paymob")).toEqual({ page: "payments", href: `/stores/${S}/settings/payments` });
  });

  it("leaves other apps out", () => {
    expect(sectionOf("google_sheets")).toBeNull();
    expect(sectionOf("whatsapp")).toBeNull();
  });
});
