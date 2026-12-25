import type { ReactNode } from "react";
import { cn } from "@workspace/ui/lib/utils";

/** "Label  value" lines of a record, one under the other. */
export function FactList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn("divide-y text-sm", className)}>{children}</dl>;
}

/** One line of a `FactList`; an empty value is a dash. */
export function Fact({ label, children, className }: { label: string; children?: ReactNode; className?: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd dir="auto" className={cn("min-w-0 text-left font-medium [overflow-wrap:anywhere]", className)}>
        {children === null || children === undefined || children === "" ? (
          <span className="font-normal text-muted-foreground">—</span>
        ) : (
          children
        )}
      </dd>
    </div>
  );
}
