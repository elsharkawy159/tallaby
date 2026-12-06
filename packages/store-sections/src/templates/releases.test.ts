import { describe, expect, it } from "vitest";
import { CODE_TEMPLATES } from "./catalog";
import { TEMPLATE_RELEASES, templateReleasedAt } from "./releases";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

describe("TEMPLATE_RELEASES", () => {
  it("has one row per template, at the template's current version", () => {
    expect(Object.keys(TEMPLATE_RELEASES).sort()).toEqual(CODE_TEMPLATES.map(({ key }) => key).sort());
    for (const template of CODE_TEMPLATES) {
      expect({ key: template.key, version: TEMPLATE_RELEASES[template.key]?.version }, "bumped a version? set `updated` to the ship day").toEqual({ key: template.key, version: template.version });
    }
  });

  it("holds real days, updated after added", () => {
    for (const [key, { added, updated }] of Object.entries(TEMPLATE_RELEASES)) {
      expect(added, key).toMatch(DAY);
      expect(Number.isNaN(Date.parse(added)), key).toBe(false);
      if (updated === undefined) continue;
      expect(updated, key).toMatch(DAY);
      expect(updated > added, key).toBe(true);
    }
  });

  it("gives the latest of the two days", () => {
    expect(templateReleasedAt("tallaby-classic")).toBe("2026-12-04");
    expect(templateReleasedAt("khodra")).toBe("2026-12-05");
    expect(templateReleasedAt("no-such-template")).toBeNull();
  });
});
