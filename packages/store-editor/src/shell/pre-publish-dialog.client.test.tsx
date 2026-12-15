import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import type { PrePublishIssue } from "../lib/pre-publish.lib";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { PrePublishDialog, PrePublishList } from "./pre-publish-dialog.client";

const issue = (over: Partial<PrePublishIssue>): PrePublishIssue => ({
  kind: "buttonNoLink",
  severity: "problem",
  pageId: "home",
  ref: { target: "page", sectionId: "s1" },
  sectionName: "Hero",
  focusSetting: "link",
  ...over,
});

const pageName = (id: string) => (id === "home" ? "Home" : "About");

function render(issues: PrePublishIssue[], locale: "ar" | "en" = "en") {
  return renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      <PrePublishList issues={issues} pageName={pageName} onFix={() => {}} />
    </NextIntlClientProvider>,
  );
}

describe("PrePublishList (F-147g)", () => {
  it("names the page and section, the problem, and a Fix button per line", () => {
    const html = render([issue({}), issue({ kind: "missingPhoto", pageId: null, ref: { target: "header" }, sectionName: "Header" })]);
    expect(html).toContain("To fix");
    expect(html).toContain("Home › Hero");
    expect(html).toContain("A button with no link. Add where it goes.");
    expect(html).toContain("Every page › Header");
    expect(html).toContain("A photo is missing.");
    expect(html.match(/aria-label="Fix in Hero"/g)).toHaveLength(1);
    expect(html).not.toContain(">Tips<");
  });

  it("shows tips in their own group with counts and the missing language", () => {
    const html = render([
      issue({}),
      issue({ kind: "missingAlt", severity: "tip", count: 2, pageId: "about", sectionName: "Story" }),
      issue({ kind: "missingTranslation", severity: "tip", count: 5, locale: "en", sectionName: "Story" }),
    ]);
    expect(html).toContain("Tips");
    expect(html).toContain("About › Story");
    expect(html).toContain("2 photos have no description.");
    expect(html).toContain("5 texts aren’t in English yet.");
  });

  it("lists 20 lines at most, then how many more", () => {
    const html = render(Array.from({ length: 23 }, (_, i) => issue({ sectionName: `S${i}` })));
    expect(html.match(/aria-label="Fix in S\d+"/g)).toHaveLength(20);
    expect(html).toContain("And 3 more.");
  });

  it("speaks plain Arabic", () => {
    const html = render([issue({}), issue({ kind: "missingTranslation", severity: "tip", count: 3, locale: "en" })], "ar");
    expect(html).toContain("زر بدون رابط");
    expect(html).toContain("3 نصوص بدون ترجمة إلى الإنجليزية.");
    expect(html).toContain("إصلاح");
  });

  it("renders nothing while closed (the editor publishes straight away when nothing needs fixing)", () => {
    const html = renderToString(
      <NextIntlClientProvider locale="en" messages={en} timeZone="Africa/Cairo">
        <PrePublishDialog open={false} issues={[issue({})]} pageName={pageName} onFix={() => {}} onOpenChange={() => {}} onPublishAnyway={() => {}} />
      </NextIntlClientProvider>,
    );
    expect(html).not.toContain("Check before you publish");
  });
});
