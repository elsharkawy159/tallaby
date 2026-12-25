"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { todoTotal, type TodoCounts } from "@workspace/lib/admin";
import { cn } from "@workspace/ui/lib/utils";
import { sectionTabs } from "./layout/sidebar.config";

/** A strip fixed under the top bar, above the page and its own tabs. */
export function SectionTabs({ counts }: { counts: TodoCounts }) {
  const pathname = usePathname();
  const link = sectionTabs(pathname);
  if (!link) return null;
  return (
    <nav
      aria-label={link.title}
      className="shrink-0 overflow-x-auto border-b bg-background px-3 [scrollbar-width:none] sm:px-4 md:px-6 [&::-webkit-scrollbar]:hidden"
    >
      <ul className="mx-auto flex h-12 w-full max-w-[1480px] min-w-max items-center gap-1">
        {link.pages.map((page) => {
          const active = page.href === pathname;
          const count = page.todo ? todoTotal(counts, page.todo) : 0;
          return (
            <li key={page.href}>
              <Link
                href={page.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-2 rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition-colors",
                  "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  active ? "bg-primary-soft text-primary-ink" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {page.tab ?? page.title}
                {count > 0 && (
                  <span className="rounded-full bg-accent-soft px-1.5 text-xs text-accent-ink tabular-nums">{count.toLocaleString("en-US")}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
