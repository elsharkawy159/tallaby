import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ChatAccountEmail, chatAccountSubject } from "./ChatAccountEmail.js";

describe("emails about a chat account", () => {
  it.each(["ar", "en"] as const)("%s: each has its own words, its day and its link", async (locale) => {
    const url = "https://chat.tallaby.com/plan";
    const subjects = new Set<string>();
    for (const kind of ["plan_ends", "stopped", "data_deleted"] as const) {
      const props = { locale, kind, trial: kind === "stopped", day: "DAY-7" };
      const out = await render(createElement(ChatAccountEmail, { ...props, url }));
      expect(out).toMatch(locale === "ar" ? /<html[^>]*dir="rtl"/ : /<html[^>]*dir="ltr"/);
      expect(out).toContain(url);
      expect(out.includes("DAY-7")).toBe(kind !== "stopped");
      expect(out).not.toMatch(/undefined|null|NaN|\[object/);
      subjects.add(chatAccountSubject(props));
    }
    expect(subjects.size).toBe(3);
  });
});
