import type { LucideIcon } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { IconTile, type Tone } from "./layout";

/* Headline numbers with the seller dashboard's look (apps/dashboard/components/seller-ui/display.tsx). */

/** Five across, three on a tablet, two on a phone with the last one wide. */
export function KpiGrid({ className, ...props }: React.ComponentProps<"dl">) {
  return <dl className={cn("m-0 grid grid-cols-5 gap-3.5 max-[1180px]:grid-cols-3 max-[600px]:grid-cols-2 max-[600px]:gap-2.5 max-[600px]:[&>:last-child]:col-span-2", className)} {...props} />;
}

export function KpiCard({ label, icon, tone, value, note }: { label: string; icon: LucideIcon; tone?: Tone; value: string; /** Which time the number is about. */ note: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-(--s-r-card) border border-(--s-line) bg-(--s-glass) px-(--s-pad-card) py-4 shadow-(--s-shadow-card) max-[600px]:rounded-[20px] max-[600px]:p-3.5">
      <dt className="flex items-center justify-between gap-2 text-[13px] font-semibold text-(--s-muted)">
        <span className="min-w-0">{label}</span>
        <IconTile icon={icon} tone={tone} className="max-[400px]:hidden" />
      </dt>
      <dd className="m-0 text-(length:--s-fs-kpi) leading-[1.2] font-bold text-(--s-ink) max-[400px]:text-[22px]">{value}</dd>
      <dd className="m-0 mt-auto text-xs text-(--s-subtle)">{note}</dd>
    </div>
  );
}
