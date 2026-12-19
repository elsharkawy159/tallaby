import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { MediaBuyerReviewedEmail, mediaBuyerReviewedSubject } from "./MediaBuyerReviewedEmail.js";

const directoryUrl = "https://tallaby.com/media-buyers";

describe("media buyer reviewed email", () => {
  it("approved: both languages, a link, no reason box", async () => {
    const out = await render(createElement(MediaBuyerReviewedEmail, { outcome: "approved", reason: "ignored", directoryUrl }));
    expect(out).toContain("تم قبول ملفك");
    expect(out).toContain("Profile approved");
    expect(out).toContain(directoryUrl);
    expect(out).not.toContain("ignored");
  });

  it("rejected: shows the reason in both languages and escapes it", async () => {
    const out = await render(createElement(MediaBuyerReviewedEmail, { outcome: "rejected", reason: "<b>add links</b>", directoryUrl }));
    expect(out).toContain("لم نقبل ملفك");
    expect(out).toContain("Profile not approved");
    expect(out).not.toContain("<b>add links</b>");
    expect(out.split("add links").length - 1).toBeGreaterThanOrEqual(2);
  });

  it("has a subject per outcome", () => {
    expect(mediaBuyerReviewedSubject("approved")).toContain("approved");
    expect(mediaBuyerReviewedSubject("rejected")).toContain("About your media buyer profile");
  });
});
