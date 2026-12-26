import { describe, expect, it } from "vitest";
import type { WhatsAppAdminSettings } from "@workspace/lib/whatsapp/admin";
import { PROVIDER_LABELS, WHATSAPP_TABS, microsToUsd, parseProviderFilter, parseTab, settingsImpact, templateSummaryText, usdToMicros } from "./whatsapp.lib";

describe("parseProviderFilter", () => {
  it("accepts the known providers only", () => {
    expect(parseProviderFilter("twilio")).toBe("twilio");
    expect(parseProviderFilter("meta")).toBe("meta");
    expect(parseProviderFilter("x")).toBeNull();
    expect(parseProviderFilter(undefined)).toBeNull();
  });
});

describe("templateSummaryText", () => {
  it("names the provider the templates went to", () => {
    expect(templateSummaryText("submit", { submitted: 2 }, "twilio")).toBe("Sent to Twilio: 2 submitted");
    expect(templateSummaryText("submit", {}, undefined)).toBe("Sent to Meta");
    expect(templateSummaryText("sync", { updated: 1 })).toBe("Statuses synced: 1 updated");
  });
  it("labels both providers", () => {
    expect(PROVIDER_LABELS.twilio).toBe("Twilio");
  });
});

describe("message prices", () => {
  it("shows the stored millionths as dollars and reads them back unchanged", () => {
    expect(microsToUsd(3600)).toBe("0.0036");
    for (const micros of [0, 1, 3650, 64_400, 999_999, 1_000_000]) expect(usdToMicros(microsToUsd(micros))).toBe(micros);
  });
  it("accepts a price from $0 to $1 with up to 6 decimals, nothing else", () => {
    expect(usdToMicros(" .005 ")).toBe(5000);
    expect(usdToMicros("0.")).toBe(0);
    for (const text of ["", ".", "1.000001", "2", "-0.1", "0.0000001", "0,5", "1e-3", "$1"]) expect(usdToMicros(text), text).toBeNull();
  });
});

describe("settingsImpact", () => {
  const settings: WhatsAppAdminSettings = {
    enabled: false,
    storesDefaultOn: true,
    sellerPriceUsdCents: 0,
    metaRateMicros: { utility: 3600, authentication: 3600, marketing: 64_400, service: 3600 },
    eventsEnabled: ["order_placed"],
    provider: "twilio",
    twilioFeeMicros: 5000,
  };
  it("asks nothing when only our own cost figures change", () => {
    expect(settingsImpact(settings, settings)).toEqual([]);
    expect(settingsImpact(settings, { ...settings, twilioFeeMicros: 1, metaRateMicros: { ...settings.metaRateMicros, utility: 1 } })).toEqual([]);
  });
  it("says who a change affects", () => {
    expect(settingsImpact(settings, { ...settings, enabled: true })[0]).toContain("shoppers of every store");
    expect(settingsImpact({ ...settings, enabled: true }, settings)[0]).toContain("no shopper and no seller");
    expect(settingsImpact(settings, { ...settings, provider: "meta" })[0]).toContain("through Meta (Cloud API) instead of Twilio");
    expect(settingsImpact(settings, { ...settings, storesDefaultOn: false })[0]).toContain("turns off for every store whose seller never changed it");
    expect(settingsImpact(settings, { ...settings, eventsEnabled: ["order_shipped"] })).toEqual([
      "Stores can now send: Order shipped.",
      "No store sends these any more: Order placed.",
    ]);
  });
});

describe("WHATSAPP_TABS", () => {
  it("puts Messages to sellers between Usage and Failed messages", () => {
    const keys = WHATSAPP_TABS.map((t) => t.key);
    expect(keys.indexOf("sellers")).toBe(keys.indexOf("usage") + 1);
    expect(keys.indexOf("failed")).toBe(keys.indexOf("sellers") + 1);
    expect(parseTab("sellers")).toBe("sellers");
  });
});
