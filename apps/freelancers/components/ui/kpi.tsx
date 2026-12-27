import { TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { IconTile, type Tone } from "./layout";

/* Headline numbers with the seller dashboard's look (apps/dashboard/components/seller-ui/display.tsx). */

/** Change against the period before, in percent. Null means there was nothing to compare with. */
function DeltaBadge({ value }: { value: number | null }) {
  const t = useTranslations("common");
  const flat = value === null || Math.abs(value) < 0.05;
  const up = !flat && value > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      dir="ltr"
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-[3px] rounded-full px-[9px] text-[11px] font-bold tabular-nums",
        flat ? "bg-(--s-fill) text-(--s-subtle)" : up ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive",
      )}
    >
      {flat ? (
        "—"
      ) : (
        <>
          <Icon aria-hidden className="size-3" />
          <span className="sr-only">{t(up ? "up" : "down")}</span>
          {Math.abs(value).toFixed(1)}%
        </>
      )}
    </span>
  );
}

/** Four across, two on a tablet and a phone. */
export function KpiGrid({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("grid grid-cols-4 gap-3.5 max-[1180px]:grid-cols-2 max-[600px]:gap-2.5", className)} {...props} />;
}

export function KpiCard({ label, icon, tone, value, note, delta }: { label: string; icon: LucideIcon; tone?: Tone; value: string; note?: React.ReactNode; /** Omit when the figure isn't compared. */ delta?: number | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-(--s-r-card) border border-(--s-line) bg-(--s-glass) px-(--s-pad-card) py-4 shadow-(--s-shadow-card) max-[600px]:rounded-[20px] max-[600px]:p-3.5">
      <div className="flex items-center justify-between gap-2 text-[13px] font-semibold text-(--s-muted)">
        <span className="min-w-0">{label}</span>
        <IconTile icon={icon} tone={tone} className="max-[400px]:hidden" />
      </div>
      <b className="text-(length:--s-fs-kpi) leading-[1.2] font-bold text-(--s-ink)">{value}</b>
      {(note || delta !== undefined) && (
        <div className="mt-auto flex min-h-[22px] items-center justify-between gap-2 text-xs text-(--s-subtle)">
          <span className="min-w-0">{note}</span>
          {delta !== undefined && <DeltaBadge value={delta} />}
        </div>
      )}
    </div>
  );
}
