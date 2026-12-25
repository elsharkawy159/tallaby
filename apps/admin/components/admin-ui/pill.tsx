import type { ReactNode } from "react";
import { cn } from "@workspace/ui/lib/utils";
import { statusMeta, type PillTone, type StatusKind } from "./status";

const TONES: Record<PillTone, string> = {
  neutral: "bg-muted text-muted-foreground",
  primary: "border-transparent bg-primary-soft text-primary-ink",
  warning: "border-transparent bg-accent-soft text-accent-ink",
  success: "border-transparent bg-success-soft text-success",
  danger: "border-transparent bg-destructive-soft text-destructive-foreground",
};

/** A small tinted label for facts that are not a status ("Primary", "First top-up"). */
export function Pill({ tone = "neutral", className, children }: { tone?: PillTone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Any status in the admin; labels and tones live in `status.ts`. */
export function StatusBadge({ kind, status, className }: { kind: StatusKind; status: string | null | undefined; className?: string }) {
  const { label, tone } = statusMeta(kind, status);
  return (
    <Pill tone={tone} className={className}>
      {label}
    </Pill>
  );
}
