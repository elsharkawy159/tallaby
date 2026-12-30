import type { InterviewStatus } from "@workspace/lib/careers";
import type { BadgeTone } from "@/components/ui";

type Shown = { status: InterviewStatus; reply: "confirmed" | "change" | null; startsAt: string };
export type InterviewState = "cancelled" | "done" | "no_show" | "record" | "change" | "confirmed" | "waiting";

export const currentTime = () => Date.now();

/** The one thing to know about an interview now. "record": it began, and nobody has said how it went. */
export function interviewState({ status, reply, startsAt }: Shown, now: number): InterviewState {
  if (status !== "scheduled") return status;
  if (Date.parse(startsAt) <= now) return "record";
  return reply ?? "waiting";
}

export const stateTone: Record<InterviewState, BadgeTone> = { cancelled: "muted", done: "success", no_show: "muted", record: "warning", change: "warning", confirmed: "success", waiting: "info" };
