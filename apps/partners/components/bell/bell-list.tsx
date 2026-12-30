import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import type { BellItem } from "./bell.lib";

/** The notifications, in the bell and on their page. */
export function BellList({ items, onOpen, className }: { items: BellItem[]; /** One was followed. */ onOpen?: () => void; className?: string }) {
  const t = useTranslations("bell");
  if (items.length === 0) return <p className="px-4 py-8 text-center text-[13px] leading-[1.7] text-pretty text-(--s-subtle)">{t("empty")}</p>;
  return (
    <ul className={cn("p-1.5", className)}>
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={item.href}
            onClick={onOpen}
            className="flex gap-2.5 rounded-xl px-2.5 py-2.5 text-[13px] leading-[1.7] text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover)"
          >
            <span className={cn("mt-[7px] size-2 shrink-0 rounded-full", !item.read && "bg-accent")}>{!item.read && <span className="sr-only">{t("new")}</span>}</span>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <span className={cn("block", !item.read && "font-semibold text-(--s-ink)")}>{item.title}</span>
              {item.reason && <span className="block text-(--s-muted)">{t("reason", { reason: item.reason })}</span>}
              <span className="block text-xs text-(--s-subtle)">{item.date}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
