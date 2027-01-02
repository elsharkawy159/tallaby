import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { formProblems, formSchema, isWholeScorecard, questionsOf, scorecardSchema, slugFrom } from "@workspace/lib/careers";
import { sanitizeRichTextHtml } from "@workspace/tiptap/sanitize";
import { JOB_TEMPLATES, jobFromTemplate, templateGroups } from "./index";

const jobs = [...JOB_TEMPLATES].map(([key, template]) => [key, jobFromTemplate(template, "ar", randomUUID)] as const);

it("lists every template once, with its own address", () => {
  expect(templateGroups().flatMap(({ templates }) => templates.map(({ key }) => key))).toEqual([...JOB_TEMPLATES.keys()]);
  expect(new Set(jobs.map(([, { title }]) => slugFrom(title.en))).size).toBe(19);
});

describe.each(jobs)("%s", (_key, job) => {
  it("could go live as it is", () => {
    expect(job.workplaceType).toBe("remote");
    expect(formSchema.safeParse(job.form).success).toBe(true);
    expect(formProblems(job.form)).toEqual([]);
    expect(scorecardSchema.safeParse(job.scorecard).success && isWholeScorecard(job.scorecard)).toBe(true);
  });

  it("is written in both languages", () => {
    const words = [job.title, job.description, ...job.stages.map(({ name }) => name), ...questionsOf(job.form).flatMap(({ label, options }) => [label, ...options.map((option) => option.label)])];
    for (const { ar, en } of words) {
      expect(ar.trim()).not.toBe("");
      expect(en).not.toMatch(/[\u0600-\u06FF]/);
      expect(en.trim()).not.toBe("");
    }
    expect(JSON.stringify(words)).not.toMatch(/shopify/i);
  });

  it("is saved as it was written", () => {
    for (const html of Object.values(job.description)) expect(sanitizeRichTextHtml(html, { tables: true })).toBe(html);
  });
});
