import type { StageKind } from "@workspace/lib/careers";
import type { BadgeTone } from "@/components/ui";

/** Never red: it marks where someone is, not how good they are. */
export const stageTone = (kind: StageKind): BadgeTone => (kind === "hired" ? "success" : kind === "rejected" || kind === "withdrawn" ? "muted" : kind === "applied" ? "warning" : "info");
