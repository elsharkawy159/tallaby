/** One allowance: what it is, what is left and a bar (AI credits, campaign emails). Server-safe. */
export function UsageMeter({
  title,
  help,
  total,
  left,
  allowance,
  label,
  children,
}: {
  title: string;
  help: string;
  /** The number shown big, already formatted. */
  total: string;
  left: number;
  allowance: number;
  /** The bar in words, for screen readers and under it. */
  label: string;
  /** What follows the label on its line. */
  children?: React.ReactNode;
}) {
  const share = allowance > 0 ? Math.min(100, Math.max(0, (left / allowance) * 100)) : 0;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-(length:--s-fs-section) font-bold text-(--s-ink)">{title}</h2>
          <p className="mt-0.5 text-pretty text-[13px] text-(--s-subtle)">{help}</p>
        </div>
        <p className="font-montserrat text-[28px] font-extrabold leading-none text-(--s-ink) tabular-nums">{total}</p>
      </div>
      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-(--s-fill)"
        role="progressbar"
        aria-label={label}
        aria-valuenow={left}
        aria-valuemin={0}
        aria-valuemax={allowance}
      >
        <div className="h-full rounded-full bg-(--s-primary) transition-[width]" style={{ width: `${share}%` }} />
      </div>
      <p className="mt-2 text-xs text-(--s-subtle)">
        {label}
        {children}
      </p>
    </>
  );
}
