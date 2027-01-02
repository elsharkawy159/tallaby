import type { StandardField, Words } from "@workspace/lib/careers";
import type { Ready, ReadyKey } from "../library.lib";

/** `hr_departments.key` of the departments that came with migration 0244. */
export type DepartmentKey = "engineering" | "product" | "commercial" | "marketing" | "support" | "operations" | "people" | "finance" | "management";

export type JobTemplate = {
  department: DepartmentKey;
  title: Words;
  about: Words;
  doing: readonly Words[];
  need: readonly Words[];
  plus: readonly Words[];
  /** The link asked for. A portfolio is required, a LinkedIn profile isn't. */
  link: Extract<StandardField, "linkedin" | "portfolio">;
  ask: readonly (ReadyKey | Ready)[];
  /** What the assessment stage is called. */
  test: Words;
  scorecard: readonly (readonly [Words, number])[];
};
