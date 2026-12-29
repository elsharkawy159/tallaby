import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { FREELANCER_SERVICE_OUTCOMES, FreelancerServiceReviewedEmail, freelancerServiceReviewedSubject } from "./FreelancerServiceReviewedEmail.js";

const base = { title: "Meta ads", servicesUrl: "https://talent.tallaby.com/dashboard/services" };

describe("freelancer service reviewed email", () => {
  it.each(FREELANCER_SERVICE_OUTCOMES)("%s: names the service in both languages and links to the services page", async (outcome) => {
    const out = await render(createElement(FreelancerServiceReviewedEmail, { ...base, outcome, reason: null }));
    expect(out.split("Meta ads").length - 1).toBeGreaterThanOrEqual(2);
    expect(out).toContain(base.servicesUrl);
    expect(out).toContain("افتح خدماتك");
    expect(out).toContain("Open your services");
  });

  it.each(["rejected", "changes_rejected", "taken_down"] as const)("%s shows Admin's reason twice, escaped", async (outcome) => {
    const out = await render(createElement(FreelancerServiceReviewedEmail, { ...base, outcome, reason: "<b>add prices</b>" }));
    expect(out).not.toContain("<b>add prices</b>");
    expect(out.split("add prices").length - 1).toBeGreaterThanOrEqual(2);
  });

  it("an approval never shows an old reason", async () => {
    for (const outcome of ["approved", "changes_approved"] as const) {
      expect(await render(createElement(FreelancerServiceReviewedEmail, { ...base, outcome, reason: "old reason" }))).not.toContain("old reason");
    }
  });

  it("has its own subject for every outcome", () => {
    expect(new Set(FREELANCER_SERVICE_OUTCOMES.map(freelancerServiceReviewedSubject)).size).toBe(FREELANCER_SERVICE_OUTCOMES.length);
  });
});
