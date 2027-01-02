import { planAllows, type PlanDates } from "@workspace/lib/billing";
import { cheapestPlanWith } from "@workspace/lib/plans";

/** The features only a paid plan has that show a lock in the dashboard (ROADMAP.md F-204). */
export type LockedFeature = "developerApi" | "googleSheets" | "advancedReports" | "affiliates";

/** The plan a lock names: the cheapest one with the feature. */
export type LockPlan = "basic" | "pro";

export const lockPlan = (feature: LockedFeature): LockPlan => (cheapestPlanWith(feature) === "pro" ? "pro" : "basic");

/** The plan to name beside a feature, or null when the store OWNER's plan already has it. Presentation only: the server refuses on its own. */
export const planBadgeFor = (owner: PlanDates | null | undefined, feature: LockedFeature): LockPlan | null =>
  planAllows(owner, feature) ? null : lockPlan(feature);
