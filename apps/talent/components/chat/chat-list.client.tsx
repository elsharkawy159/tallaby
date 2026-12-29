"use client";

import { useRef, useState } from "react";
import { MessagesSquare, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { freelancerImageUrl } from "@workspace/lib/freelancers";
import type { ChatRow } from "@workspace/lib/freelancers/server";
import { cn } from "@workspace/ui/lib/utils";
import { EmptyState, TextInput } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { Link, usePathname } from "@/i18n/navigation";
import { formatDate, formatTime } from "@/lib/i18n/format.lib";
import { readPrivate, useLive } from "@/lib/live.client";

const day = (at: string, locale: string) => formatDate(at, locale);

/** The conversations, the newest first. It stays open beside one on a wide screen. */
export function ChatList({ first }: { first: ChatRow[] }) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const pathname = usePathname();
  const [chats, setChats] = useState(first);
  const [query, setQuery] = useState("");
  const asked = useRef(0);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);

  const read = async (q: string) => {
    const turn = ++asked.current;
    const rows = await readPrivate<ChatRow[]>(`/api/chats?${new URLSearchParams({ q })}`);
    // An older answer must not replace a newer one.
    if (rows && turn === asked.current) setChats(rows);
  };
  useLive(() => void read(query), 15_000);

  if (first.length === 0 && chats.length === 0 && !query) return <EmptyState icon={MessagesSquare} title={t("emptyTitle")} description={t("emptyBody")} />;
  return (
    <>
      <div className="relative border-b border-(--s-line) p-3">
        <Search aria-hidden className="pointer-events-none absolute start-6 top-1/2 size-4 -translate-y-1/2 text-(--s-subtle)" />
        <TextInput
          type="search"
          value={query}
          maxLength={60}
          aria-label={t("search")}
          placeholder={t("search")}
          className="ps-9"
          onChange={(event) => {
            const { value } = event.target;
            setQuery(value);
            clearTimeout(wait.current);
            wait.current = setTimeout(() => void read(value), 250);
          }}
        />
      </div>
      {chats.length === 0 && <p className="px-4 py-8 text-center text-[13px] text-(--s-subtle)">{t("nothingFound")}</p>}
      <ul className="min-h-0 flex-1 divide-y divide-(--s-line-soft) overflow-y-auto">
        {chats.map(({ id, person, last, at, unread }) => {
          const href = `/dashboard/messages/${id}`;
          const name = person.name ?? t("someone");
          const today = day(at, locale) === day(new Date().toISOString(), locale);
          return (
            <li key={id}>
              <Link href={href} aria-current={pathname === href ? "page" : undefined} className="flex min-h-[72px] items-center gap-3 px-4 py-3 transition-colors hover:bg-(--s-hover) aria-[current=page]:bg-(--s-tint)">
                <Avatar name={name} src={freelancerImageUrl(person.photoPath)} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <bdi className="truncate text-sm font-bold text-(--s-ink)">{name}</bdi>
                    <time dateTime={at} suppressHydrationWarning className="shrink-0 text-[11px] text-(--s-subtle)">
                      {today ? formatTime(at, locale) : day(at, locale)}
                    </time>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className={cn("truncate text-[13px] text-(--s-muted)", unread > 0 && "font-semibold text-(--s-ink)")}>
                      {last.mine && `${t("you")} `}
                      <bdi>{last.body || t("files", { count: last.files })}</bdi>
                    </span>
                    {unread > 0 && (
                      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                        <span className="sr-only">{t("new")} </span>
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
