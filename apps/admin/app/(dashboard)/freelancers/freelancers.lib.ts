import { sameServiceContent, type ServiceContent, type ServiceState } from "@workspace/lib/freelancers";
import type { PillTone } from "@/components/admin-ui";

/** Admin › Freelancers (ROADMAP.md F-182): tabs and labels. Pure. */

export const TABS = ["review", "freelancers", "ratings", "reports", "categories", "settings"] as const;
export type FreelancersTab = (typeof TABS)[number];

export const TAB_LABELS: Record<FreelancersTab, string> = {
  review: "To review",
  freelancers: "Freelancers",
  ratings: "Ratings",
  reports: "Reports",
  categories: "Categories",
  settings: "Settings",
};

export const SERVICE_STATES: Record<ServiceState, { label: string; tone: PillTone; /** Sellers can be shown it, so it can be taken down. */ approved: boolean }> = {
  in_review: { label: "To review", tone: "warning", approved: false },
  live: { label: "Live", tone: "success", approved: true },
  hidden: { label: "Hidden by the freelancer", tone: "neutral", approved: true },
  rejected: { label: "Rejected", tone: "danger", approved: false },
  edit_in_review: { label: "Live, edit to review", tone: "warning", approved: true },
  edit_rejected: { label: "Live, edit rejected", tone: "neutral", approved: true },
};

export type ChangedPart = "title" | "category" | "description" | "questions" | "pictures";

/** What an edit of a live service changes. Empty for a new service. */
export function changedParts(live: ServiceContent | null, next: ServiceContent): ChangedPart[] {
  if (!live) return [];
  const changed = (part: Partial<ServiceContent>) => !sameServiceContent(live, { ...live, ...part });
  const parts: [ChangedPart, Partial<ServiceContent>][] = [
    ["title", { title: next.title }],
    ["category", { category: next.category }],
    ["description", { description: next.description }],
    ["questions", { faqs: next.faqs }],
    ["pictures", { coverPath: next.coverPath, galleryPaths: next.galleryPaths }],
  ];
  return parts.filter(([, part]) => changed(part)).map(([name]) => name);
}

const NEW_ACCOUNT_DAYS = 30;

/** A rating from an account this young is worth a second look. */
export const isNewAccount = (since: string, now = Date.now()) => now - Date.parse(since) < NEW_ACCOUNT_DAYS * 24 * 60 * 60 * 1000;
