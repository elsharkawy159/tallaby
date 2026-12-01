import Link from "next/link";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import { souqCategoryLinkTarget } from "@workspace/lib/souq";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { souqCategoryHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

/** Sub-category chips (rolled-up, non-empty), scrolling sideways on phones. */
export function SouqCategoryChips({ nodes, locale }: { nodes: SouqCategoryNode[]; locale: SouqLocale }) {
  if (nodes.length === 0) return null;
  return (
    <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {nodes.map((node) => (
        <li key={node.id} className="shrink-0">
          <Link
            href={souqCategoryHref(locale, souqCategoryLinkTarget(node).slug)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-4 text-sm transition hover:border-primary hover:text-primary"
          >
            <span className="max-w-48 truncate">{souqCategoryName(node, locale)}</span>
            <span className="text-xs text-muted-foreground">{node.totalCount}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
