export const FILTERS = ["open", "new", "in_progress", "ready", "declined", "all"] as const;
export type ThemeRequestFilterKey = (typeof FILTERS)[number];

export const FILTER_LABELS: Record<ThemeRequestFilterKey, string> = {
  open: "Open",
  new: "New",
  in_progress: "In progress",
  ready: "Ready",
  declined: "Declined",
  all: "All (latest 100)",
};
