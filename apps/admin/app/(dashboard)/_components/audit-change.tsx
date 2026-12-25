import { cn } from "@workspace/ui/lib/utils";
import { changeSummary } from "../sellers/[id]/seller-admin.lib";

/** What an audit row changed, shortened; a click shows the full text. Wraps inside the width it is given. */
export function AuditChange({ before, after, className }: { before: unknown; after: unknown; className?: string }) {
  const { short, full } = changeSummary(before, after);
  const text = "whitespace-pre-line [overflow-wrap:anywhere]";
  if (short === full) return <div className={cn("text-xs text-muted-foreground", text, className)}>{full}</div>;
  return (
    <details className={cn("group text-xs text-muted-foreground", className)}>
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className={cn("block group-open:hidden", text)}>{short}</span>
        <span className="font-medium text-foreground group-open:hidden">Show all</span>
        <span className="hidden font-medium text-foreground group-open:inline">Show less</span>
      </summary>
      <div className={cn("mt-1", text)}>{full}</div>
    </details>
  );
}
