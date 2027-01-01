import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";

/** One tab of a `TabRow`: a page's list with another filter, and how many it has, when that says something. */
export function TabLink({ href, current, count, children }: { href: string; current: boolean; count?: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={current ? "true" : undefined}
      className={cn(
        "inline-flex h-(--s-h-tab) shrink-0 items-center gap-1.5 rounded-full border border-(--s-field) px-3.5 text-[13px] font-semibold text-(--s-muted) no-underline transition-colors duration-150 hover:text-(--s-ink) max-[600px]:h-10",
        current && "border-transparent bg-(--s-solid) text-(--s-solid-fg) hover:text-(--s-solid-fg)",
      )}
    >
      {children}
      {count !== undefined && <span className={cn("text-xs font-medium", !current && "text-(--s-subtle)")}>{count}</span>}
    </Link>
  );
}
