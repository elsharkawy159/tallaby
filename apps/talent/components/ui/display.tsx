import type { LucideIcon } from "lucide-react";
import { Info } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { IconTile } from "./layout";

/* Read-only parts with the seller dashboard's look (apps/dashboard/components/seller-ui/display.tsx). */

export type BadgeTone = "success" | "danger" | "warning" | "info" | "muted";

const BADGES: Record<BadgeTone, string> = {
  success: "bg-success-soft text-success",
  danger: "bg-destructive-soft text-destructive",
  warning: "bg-accent-soft text-accent-ink",
  info: "bg-primary-soft text-primary-ink",
  muted: "bg-(--s-fill) text-(--s-muted)",
};

export function StatusBadge({ tone = "muted", className, children }: { tone?: BadgeTone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", BADGES[tone], className)}>
      <i aria-hidden className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

/** Nothing here yet: icon, title, one line, one action. */
export function EmptyState({ icon, title, description, action }: { icon: LucideIcon; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-(--s-pad-card) pt-8 pb-8 text-center">
      <IconTile icon={icon} className="size-11 rounded-[14px] [&_svg]:size-5" />
      <b className="mt-1.5 text-sm font-bold text-(--s-ink)">{title}</b>
      {description && <p className="max-w-[340px] text-[12.5px] leading-[1.7] text-pretty text-(--s-subtle)">{description}</p>}
      {action && <div className="mt-2.5">{action}</div>}
    </div>
  );
}

const NOTES = {
  default: "bg-(--s-tint) text-(--s-muted)",
  info: "bg-primary-soft text-primary-ink",
  amber: "bg-accent-soft text-accent-ink",
  danger: "bg-destructive-soft text-destructive",
  success: "bg-success-soft text-success",
} as const;

/** A short explanation, or the answer to what someone just did (give it `role="alert"` then). */
export function Note({ tone = "default", icon: Icon = Info, className, children, ...props }: React.ComponentProps<"div"> & { tone?: keyof typeof NOTES; icon?: LucideIcon }) {
  return (
    <div className={cn("flex items-start gap-2 rounded-(--s-r-field) px-3 py-2.5 text-[12.5px] leading-[1.7]", NOTES[tone], className)} {...props}>
      <Icon aria-hidden className="mt-[3px] size-[15px] shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
