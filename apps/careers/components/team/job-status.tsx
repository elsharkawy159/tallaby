import { useTranslations } from "next-intl";
import type { JobState } from "@workspace/lib/careers";
import { StatusBadge, type BadgeTone } from "@/components/ui";

const TONES: Record<JobState, BadgeTone> = { draft: "muted", pending_approval: "warning", published: "success", scheduled: "info", paused: "warning", expired: "muted", closed: "muted", archived: "muted" };

export function JobStatus({ state }: { state: JobState }) {
  const t = useTranslations("team.jobState");
  return <StatusBadge tone={TONES[state]}>{t(state)}</StatusBadge>;
}
