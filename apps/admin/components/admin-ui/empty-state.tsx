import type { ReactNode } from "react";

/** Nothing to show: says so, and what to do next when there is something to do. */
export function EmptyState({ title, hint, action }: { title: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-8 text-center text-sm whitespace-normal">
      <p className="text-muted-foreground">{title}</p>
      {hint && <p className="max-w-[56ch] text-xs text-muted-foreground">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
