import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CHANGELOG_RULE_START,
  describeMissingChangelog,
  featuresMissingChangelog,
  parseRoadmapStatuses,
  roadmapIdCovers,
} from "./changelog-roadmap.lib";
import { readChangelogEntries } from "./changelog.server";

const ROADMAP = path.join(process.cwd(), "..", "..", "ROADMAP.md");

describe("every feature marked Live since rule 24 has a changelog entry", () => {
  it("ROADMAP.md has no Live feature without an entry or a 'no changelog' note", () => {
    const statuses = parseRoadmapStatuses(readFileSync(ROADMAP, "utf8"));
    // The parser must keep finding ROADMAP.md's Status lines, or this guard checks nothing.
    expect(statuses.length).toBeGreaterThan(50);
    expect(statuses.some((status) => status.live)).toBe(true);

    // Both languages carry the same roadmap ids (changelog.test.ts), so one is enough.
    const ids = readChangelogEntries("en").flatMap((entry) => (entry.roadmap ? [entry.roadmap] : []));
    const missing = featuresMissingChangelog(statuses, ids);
    expect(missing, describeMissingChangelog(missing)).toEqual([]);
  });
});

describe("parseRoadmapStatuses", () => {
  const roadmap = [
    "# Roadmap",
    "> **Status:** Created 2026-10-28.",
    "## 4. Features and tasks",
    "### F-21 Deposit — P0",
    "**Status:** [Live] 2026-12-10, pushed to `main`.",
    "  **Status:** [Built 2026-11-12, not deployed] the first slice.",
    "### Business update 2026-11-03",
    "**Status:** [Live] 2026-12-20 (no feature heading above).",
    "### F-100 Tallaby Pay — P1",
    "- **Status:** [Live 2026-12-09] switch on.",
    "### F-101 Code sections",
    "**Status:** Live 2026-12-11; no changelog (developers only).",
    "### F-06 Push alerts",
    "**Status:** [Live] F-06a/b built 2026-10-30; changed 2026-12-12.",
    "### F-17 Public API",
    "**Status:** [Built, not deployed] 2026-12-15. Goes live later.",
    "### F-55 Plans",
    "**Status:** [Built, off until the USD switch] 2026-11-03: live cost measurement 2026-12-20.",
    "## 5. Intake",
    "**Status:** [Live] 2026-12-30",
  ].join("\r\n");

  const statuses = parseRoadmapStatuses(roadmap);
  const byId = (id: string) => statuses.filter((status) => status.id === id);

  it("reads Status lines only under a feature heading, with CRLF endings", () => {
    expect(statuses.map((status) => status.id)).toEqual(["F-21", "F-21", "F-100", "F-101", "F-06", "F-17", "F-55"]);
    expect(byId("F-21")[0]).toMatchObject({ line: 5, live: true, liveDate: "2026-12-10", optOut: false });
  });

  it("knows Live only when the status starts with it, in every written form", () => {
    expect(byId("F-21")[1]).toMatchObject({ live: false, liveDate: null });
    expect(byId("F-100")[0]).toMatchObject({ live: true, liveDate: "2026-12-09" });
    expect(byId("F-101")[0]).toMatchObject({ live: true, liveDate: "2026-12-11", optOut: true });
    expect(byId("F-17")[0]!.live).toBe(false);
    expect(byId("F-55")[0]!.live).toBe(false);
  });

  it("takes the first date after Live", () => {
    expect(byId("F-06")[0]!.liveDate).toBe("2026-10-30");
  });

  it("asks for an entry only for features live since the rule's start, without one or an opt-out", () => {
    const missing = featuresMissingChangelog(statuses, ["F-127"]);
    expect(missing.map((status) => status.id)).toEqual(["F-21", "F-100"]);
    expect(featuresMissingChangelog(statuses, ["F-21d", "F-100"])).toEqual([]);
    expect(featuresMissingChangelog(statuses, [], "2026-12-10").map((status) => status.id)).toEqual(["F-21"]);
    expect(CHANGELOG_RULE_START).toBe("2026-12-08");
  });

  it("tells the session what to do", () => {
    const message = describeMissingChangelog(featuresMissingChangelog(statuses, []));
    expect(message).toContain("ROADMAP.md:5 F-21 is marked Live on 2026-12-10");
    expect(message).toContain("apps/marketing/content/changelog/<ar|en>/<slug>.md");
    expect(message).toContain('"roadmap: F-21"');
    expect(message).toContain("no changelog");
  });
});

describe("roadmapIdCovers", () => {
  it("matches the feature or one of its tasks, never a longer number", () => {
    expect(roadmapIdCovers("F-21", "F-21")).toBe(true);
    expect(roadmapIdCovers("F-21d", "F-21")).toBe(true);
    expect(roadmapIdCovers("F-210", "F-21")).toBe(false);
    expect(roadmapIdCovers("F-2", "F-21")).toBe(false);
    expect(roadmapIdCovers("F-21", "F-21d")).toBe(false);
  });
});
