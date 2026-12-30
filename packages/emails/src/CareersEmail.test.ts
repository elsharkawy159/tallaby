import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { CareersEmail, careersEmailSubject } from "./CareersEmail.js";

const URL = "https://careers.tallaby.com/my-applications";

describe("careers email", () => {
  it.each(["ar", "en"] as const)("%s: says which job, and where to see it", async (locale) => {
    const out = await render(createElement(CareersEmail, { kind: "application_received", locale, job: "B2B <b>Sales</b>", url: URL }));
    expect(out).toContain(URL);
    expect(out).toContain("B2B &lt;b&gt;Sales&lt;/b&gt;");
    // In the letter itself, and again among the icons below it.
    expect(out.split('href="https://www.linkedin.com/company/tallaby"')).toHaveLength(3);
    expect(out).toMatch(locale === "ar" ? /<html[^>]*dir="rtl"/ : /<html[^>]*dir="ltr"/);
    expect(out).not.toMatch(/undefined|null|\[object/);
    expect(careersEmailSubject({ kind: "application_received", job: "Designer" }, locale)).toContain("Designer");
  });

  it.each(["ar", "en"] as const)("%s: shows the code and how long it works", async (locale) => {
    const out = await render(createElement(CareersEmail, { kind: "sign_in_code", locale, code: "048213", minutes: 15 }));
    expect(out).toContain("048213");
    expect(out).toMatch(/15/);
    expect(careersEmailSubject({ kind: "sign_in_code" }, locale)).not.toContain("048213");
  });

  it.each(["ar", "en"] as const)("%s: a written message stays plain text, with its links", async (locale) => {
    const message = { kind: "message" as const, subject: "Hello <i>you</i>", body: "Hi <b>Sara</b>,\nsee https://meet.example/abc?a=1&b=2.\n\njavascript:alert(1)" };
    const out = await render(createElement(CareersEmail, { ...message, locale, url: URL }));
    expect(out).toContain("&lt;b&gt;Sara&lt;/b&gt;");
    expect(out).toContain('href="https://meet.example/abc?a=1&amp;b=2"');
    expect(out).not.toContain('href="javascript');
    expect(out).toContain(URL);
    expect(careersEmailSubject(message, locale)).toBe(message.subject);
  });

  const interview = { job: "Designer", url: URL, day: "Tuesday 5 January 2027", time: "2:30 pm", city: "Cairo", minutes: 45, mode: "online" as const, place: "https://meet.example/abc", instructions: "Bring <b>nothing</b>\nSmile" };
  const kinds = ["interview_scheduled", "interview_changed", "interview_cancelled", "interview_reminder", "interview_change_asked"] as const;
  it.each(kinds.flatMap((kind) => [["ar", kind], ["en", kind]] as const))("%s: %s says when, and names the job", async (locale, kind) => {
    for (const toTeam of [true, false]) {
      const out = await render(createElement(CareersEmail, { kind, toTeam, locale, ...interview }));
      expect(out).toContain("2:30 pm");
      expect(out).not.toMatch(/undefined|null|\[object|<b>nothing/);
      // Nobody should follow the link to a call that is off.
      expect(out.includes(`href="${interview.place}"`)).toBe(kind !== "interview_cancelled");
      expect(careersEmailSubject({ kind, toTeam, job: "Designer" }, locale)).toContain("Designer");
    }
  });

  it("links only web addresses", async () => {
    const out = await render(createElement(CareersEmail, { kind: "interview_scheduled", toTeam: false, locale: "en", ...interview, place: "javascript:alert(1)" }));
    expect(out).not.toContain('href="javascript');
  });
});
