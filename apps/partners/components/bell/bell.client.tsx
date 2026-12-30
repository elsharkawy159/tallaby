"use client";

import { useState, useTransition } from "react";
import { Bell as BellIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";
import { openBell } from "@/actions/bell";
import { Link } from "@/i18n/navigation";
import { bellKey, unreadKeys, type BellItem } from "./bell.lib";

/** The notifications in the top bar. Opening it reads them again and marks them read; the new ones stay marked until it closes. */
export function Bell({ initial }: { initial: BellItem[] }) {
  const t = useTranslations("bell");
  const [open, setOpen] = useState(false);
  const [latest, setLatest] = useState<BellItem[] | null>(null);
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  const items = latest ?? initial;
  // From the page, not from `latest`: a refresh of the page can bring newer ones.
  const unread = unreadKeys(initial, seen).length;

  function onOpenChange(next: boolean) {
    setOpen(next);
    setFailed(false);
    if (!next) return setLatest(null);
    start(async () => {
      const answer = await openBell().catch(() => ({ error: "generic" as const }));
      if (answer.error !== null) return setFailed(true);
      setLatest(answer.items);
      setSeen((before) => new Set([...before, ...unreadKeys(initial, before), ...answer.items.map(bellKey)]));
    });
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        aria-label={unread ? t("openUnread", { count: unread }) : t("title")}
        title={t("title")}
        className="relative grid size-11 cursor-pointer place-items-center rounded-full text-(--s-muted) transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) data-[state=open]:bg-(--s-hover)"
      >
        <BellIcon aria-hidden className="size-5" />
        {unread > 0 && (
          <span aria-hidden className="absolute end-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10.5px] leading-none font-bold text-accent-foreground">
            {unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label={t("title")}
        className="flex max-h-[min(480px,70dvh)] w-[min(360px,calc(100vw-24px))] flex-col overflow-hidden rounded-(--s-r-menu) border-(--s-line) bg-(--s-surface) p-0 shadow-(--s-shadow-menu)"
      >
        <b className="border-b border-(--s-line) px-4 py-3 text-sm font-bold text-(--s-ink)">{t("title")}</b>
        {failed && (
          <p role="alert" className="px-4 pt-3 text-xs font-semibold text-destructive">
            {t("failed")}
          </p>
        )}
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] leading-[1.7] text-pretty text-(--s-subtle)">{t("empty")}</p>
        ) : (
          <ul className="overflow-y-auto overscroll-contain p-1.5">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={() => onOpenChange(false)}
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
        )}
      </PopoverContent>
    </Popover>
  );
}
