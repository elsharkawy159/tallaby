import { describe, expect, it } from "vitest";
import { PROVIDER_LABELS, WHATSAPP_TABS, messageStatusTone, parseProviderFilter, parseTab, templateSummaryText } from "./whatsapp.lib";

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

describe("messageStatusTone", () => {
  it("marks delivered and read as success, failed as danger, the rest neutral", () => {
    expect(messageStatusTone("delivered")).toBe("success");
    expect(messageStatusTone("read")).toBe("success");
    expect(messageStatusTone("failed")).toBe("danger");
    for (const s of ["queued", "sending", "sent", "skipped", "unknown", "x"]) expect(messageStatusTone(s)).toBe("neutral");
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
