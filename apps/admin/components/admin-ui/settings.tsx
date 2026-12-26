import type { ReactNode } from "react";
import { Label } from "@workspace/ui/components/label";
import { cn } from "@workspace/ui/lib/utils";
import { dateTime } from "./format";

/** One switch or choice: its name, what it does, and the control on the right. */
export function SettingRow({
  title,
  description,
  htmlFor,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** The control's id, so the title is its label. */
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
      <div className="min-w-0 space-y-1">
        {htmlFor ? <Label htmlFor={htmlFor}>{title}</Label> : <p className="text-sm leading-none font-medium">{title}</p>}
        {description && <p className="text-[13px] text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export interface SettingChange {
  at: string | null;
  by: string | null;
}

/** Who changed a setting last. `null` = never changed from the admin; nothing at all when it isn't known (`undefined`). */
export function LastChange({ change }: { change: SettingChange | null | undefined }) {
  if (change === undefined) return null;
  return (
    <p className="text-xs text-muted-foreground">
      {change ? (
        <>
          Last changed {dateTime(change.at)}
          {change.by && (
            <>
              {" "}
              by <bdi>{change.by}</bdi>
            </>
          )}
          .
        </>
      ) : (
        "Never changed from here."
      )}
    </p>
  );
}

/** The foot of a form: says when something isn't saved, and stays in view while the form scrolls. Goes last inside its `Panel`. */
export function SaveBar({
  dirty,
  status = dirty ? "Unsaved changes" : "Nothing to save",
  note,
  className,
  children,
}: {
  dirty: boolean;
  /** In place of "Unsaved changes" / "Nothing to save", for a form that sends rather than saves. */
  status?: ReactNode;
  note?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 rounded-b-[14px] border-t bg-card px-4 py-3 sm:px-5",
        className,
      )}
    >
      <div className="min-w-0 text-[13px] text-muted-foreground">
        <p role="status" className={cn("flex items-center gap-2", dirty && "font-medium text-accent-ink")}>
          <span className={cn("size-2 shrink-0 rounded-full", dirty ? "bg-accent" : "bg-muted-foreground/40")} aria-hidden />
          <span className="min-w-0">{status}</span>
        </p>
        {note}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
