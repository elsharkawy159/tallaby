import type { ProjectStatus, QuoteStatus, RequestStatus } from "@workspace/lib/freelancers";
import type { BadgeTone } from "@/components/ui";

export const PROJECT_TONES: Record<ProjectStatus, BadgeTone> = { pending: "warning", in_progress: "info", delivered: "success", revision_requested: "warning", completed: "success", cancelled: "muted" };
export const REQUEST_TONES: Record<RequestStatus, BadgeTone> = { open: "info", accepted: "success", declined: "muted", cancelled: "muted" };
export const QUOTE_TONES: Record<QuoteStatus, BadgeTone> = { sent: "info", accepted: "success", declined: "muted", withdrawn: "muted" };
