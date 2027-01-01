import type { LucideIcon } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";

/** Two or three ways to see a page, side by side, each with its own address. */
export function Segments({ label, items }: { label: string; items: { href: string; text: string; icon?: LucideIcon; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex max-w-full shrink-0 gap-0.5 self-start rounded-full border border-(--s-field) p-0.5">
      {items.map(({ href, text, icon: Icon, current }) => (
        <Link
          key={href}
          href={href}
          scroll={false}
          aria-current={current ? "true" : undefined}
          className={cn("inline-flex h-8 min-w-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-(--s-muted) no-underline hover:text-(--s-ink) max-[600px]:h-9 [&_svg]:size-4 [&_svg]:shrink-0", current && "bg-(--s-fill) text-(--s-ink)")}
        >
          {Icon && <Icon aria-hidden />}
          <bdi className="truncate">{text}</bdi>
        </Link>
      ))}
    </nav>
  );
}
