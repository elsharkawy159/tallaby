import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { TALENT_EMAIL_KINDS, TalentEmail, talentEmailSubject } from "./TalentEmail.js";

const base = { title: "Shoot 20 products", name: "Nour", url: "https://talent.tallaby.com/dashboard/proposals" };

describe("talent email", () => {
  it.each(TALENT_EMAIL_KINDS.filter((kind) => kind !== "message_unread"))("%s: names the job or project in both languages and links to its page", async (kind) => {
    const out = await render(createElement(TalentEmail, { ...base, kind, reason: null }));
    expect(out.split(base.title).length - 1).toBeGreaterThanOrEqual(2);
    expect(out).toContain(base.url);
  });

  it.each(["proposal_received", "proposal_accepted", "job_invitation", "quote_accepted", "work_delivered", "changes_requested", "work_completed", "project_cancelled", "review_received", "message_unread"] as const)("%s names the other person", async (kind) => {
    expect(await render(createElement(TalentEmail, { ...base, kind, reason: null }))).toContain("Nour");
  });

  it("shows Admin's reason, escaped, only where there is one to act on", async () => {
    const withReason = (kind: (typeof TALENT_EMAIL_KINDS)[number]) => render(createElement(TalentEmail, { ...base, kind, reason: "<b>no number</b>" }));
    for (const kind of ["text_refused", "job_removed"] as const) {
      const out = await withReason(kind);
      expect(out).not.toContain("<b>no number</b>");
      expect(out.split("no number").length - 1).toBeGreaterThanOrEqual(2);
    }
    expect(await withReason("proposal_rejected")).not.toContain("no number");
  });

  it("has its own subject for each kind", () => {
    expect(new Set(TALENT_EMAIL_KINDS.map(talentEmailSubject)).size).toBe(TALENT_EMAIL_KINDS.length);
  });
});
