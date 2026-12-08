/**
 * The guard of CLAUDE.md rule 24 (ROADMAP.md F-137): a ROADMAP.md feature
 * marked Live on or after the rule's start needs a changelog entry, unless its
 * Status says "no changelog". Pure; changelog-roadmap.test.ts reads the files.
 */

/** The day rule 24 started. Features that went live before it are exempt. */
export const CHANGELOG_RULE_START = "2026-12-08";

export type RoadmapFeatureStatus = {
  /** "F-127", from the `### F-127 …` heading the Status line sits under. */
  id: string;
  /** 1-based line of the Status line in ROADMAP.md. */
  line: number;
  /** The text after `**Status:**`. */
  status: string;
  /** The Status starts with Live (`[Live] …`, `[Live 2026-12-09]`, `Live …`). */
  live: boolean;
  /** The first YYYY-MM-DD after the word Live, or null. */
  liveDate: string | null;
  /** The Status says "no changelog" (not seller- or visitor-visible). */
  optOut: boolean;
};

const FEATURE_HEADING_RE = /^#{2,4}\s+(F-\d+)\b/;
const OTHER_HEADING_RE = /^#{1,4}\s/;
/** `**Status:** …`, also as a list item (`- **Status:** …`) or indented under a task. */
const STATUS_RE = /^\s*(?:[-*]\s+)?\*\*Status:\*\*\s*(.*)$/;
/** Live as the status itself: "[Live] …", "[Live 2026-12-09] …", "Live 2026-12-09 …", "**[Live]** …". */
const LIVE_RE = /^[*\s]*\[?\s*Live\b/i;
const DATE_RE = /\b(\d{4}-\d{2}-\d{2})\b/;

/** Every `**Status:**` line under a `### F-xxx` heading, with what it says about going live. */
export function parseRoadmapStatuses(markdown: string): RoadmapFeatureStatus[] {
  const statuses: RoadmapFeatureStatus[] = [];
  let feature: string | null = null;
  markdown.split(/\r?\n/).forEach((text, index) => {
    const heading = FEATURE_HEADING_RE.exec(text);
    if (heading) {
      feature = heading[1]!;
      return;
    }
    // Any other heading ends the feature, so a Status under "## 5." or "### Business update" is ignored.
    if (OTHER_HEADING_RE.test(text)) {
      feature = null;
      return;
    }
    const match = STATUS_RE.exec(text);
    if (!match || !feature) return;
    const status = match[1]!.trim();
    const live = LIVE_RE.test(status);
    const afterLive = live ? status.slice(status.search(/Live/i)) : "";
    statuses.push({
      id: feature,
      line: index + 1,
      status,
      live,
      liveDate: live ? (DATE_RE.exec(afterLive)?.[1] ?? null) : null,
      optOut: /\bno changelog\b/i.test(status),
    });
  });
  return statuses;
}

/** Whether an entry's `roadmap` id covers a feature: the id itself or one of its tasks (F-21 ← F-21d). */
export function roadmapIdCovers(entryRoadmap: string, featureId: string): boolean {
  if (!entryRoadmap.startsWith(featureId)) return false;
  return /^[a-z]?$/.test(entryRoadmap.slice(featureId.length));
}

/**
 * The Status lines that need an entry and have none: Live on or after
 * `since`, not opted out, and no entry's `roadmap` covers the feature.
 */
export function featuresMissingChangelog(
  statuses: readonly RoadmapFeatureStatus[],
  entryRoadmapIds: readonly string[],
  since: string = CHANGELOG_RULE_START,
): RoadmapFeatureStatus[] {
  return statuses.filter(
    (status) =>
      status.live &&
      status.liveDate !== null &&
      status.liveDate >= since &&
      !status.optOut &&
      !entryRoadmapIds.some((id) => roadmapIdCovers(id, status.id)),
  );
}

/** The failure message: what the session must do for each feature. */
export function describeMissingChangelog(missing: readonly RoadmapFeatureStatus[]): string {
  return missing
    .map(
      (status) =>
        `ROADMAP.md:${status.line} ${status.id} is marked Live on ${status.liveDate} but has no changelog entry. ` +
        `Add apps/marketing/content/changelog/<ar|en>/<slug>.md with "roadmap: ${status.id}" via the changelog-entry skill ` +
        `(CLAUDE.md rule 24), or write "no changelog" in its Status if sellers and visitors can't see it.`,
    )
    .join("\n");
}
