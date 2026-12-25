import type { ReactNode } from "react";
import { cn } from "@workspace/ui/lib/utils";

/** The admin's one surface: a bordered block with a header and a body. */
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-[14px] border bg-card shadow-xs", className)}>{children}</div>
  );
}

export function PanelHeader({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** A link, a button or a legend, on the right. */
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-[18px]">
      <div className="min-w-0">
        <h2 className="text-[15px] font-bold">{title}</h2>
        {description && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PanelBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex min-w-0 flex-1 flex-col px-4 pt-4 pb-5 sm:px-5", className)}>{children}</div>;
}

/** A small line at the foot of a panel that explains its numbers. */
export function Note({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mt-auto border-t pt-3.5 text-xs text-muted-foreground [&_b]:text-foreground", className)}>
      {children}
    </div>
  );
}
