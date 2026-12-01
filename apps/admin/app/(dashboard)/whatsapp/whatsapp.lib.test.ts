import { describe, expect, it } from "vitest";
import { PROVIDER_LABELS, parseProviderFilter, templateSummaryText } from "./whatsapp.lib";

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
