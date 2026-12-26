import type { ReactNode } from "react";
import { Panel } from "./panel";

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

/** What an admin whose role can't open a page sees. The page checks first and renders this, so it never crashes. */
export function NoAccess({ to = "see this page" }: { to?: string }) {
  return (
    <Panel>
      <EmptyState title={`You don't have permission to ${to}.`} hint="Ask an admin of the team if you need it." />
    </Panel>
  );
}
