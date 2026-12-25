import type { ReactNode } from "react";
import { cn } from "@workspace/ui/lib/utils";

/**
 * The frame of every admin page: one title, one line saying what the page is
 * for, its actions, its tabs, then the content. Title and description belong to
 * the static shell, so keep them outside `<Suspense>`.
 */
export function AdminPage({
  title,
  header,
  description,
  actions,
  tabs,
  width = "default",
  children,
}: {
  title?: ReactNode;
  /** A record's own header (`IdentityHeader`), in place of title, description and actions. */
  header?: ReactNode;
  description?: ReactNode;
  /** At most one orange button (`Button` default); the rest are `outline`. */
  actions?: ReactNode;
  /** `UrlTabs`, when the whole page is tabbed. */
  tabs?: ReactNode;
  /** `narrow` for forms and settings. */
  width?: "default" | "narrow";
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto flex w-full min-w-0 flex-col gap-5", width === "narrow" ? "max-w-3xl" : "max-w-[1480px]")}>
      {header ?? (
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-[22px] leading-tight font-bold">{title}</h1>
            {/* A div: the description may stream in, with its own skeleton. */}
            {description && <div className="mt-1 max-w-[80ch] text-[13px] text-muted-foreground">{description}</div>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
        </header>
      )}
      {tabs}
      {children}
    </div>
  );
}
