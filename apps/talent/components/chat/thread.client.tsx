"use client";

import { Fragment, useRef, useState } from "react";
import { ArrowRight, Check, CheckCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CHAT_PAGE_SIZE, freelancerImageUrl, isTalentImage, talentFileUrl } from "@workspace/lib/freelancers";
import type { ChatMessage, ChatState } from "@workspace/lib/freelancers/server";
import { cn } from "@workspace/ui/lib/utils";
import { readChat } from "@/actions/chat";
import { FileList } from "@/components/file-list";
import { Button, IconButton } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { formatDate, formatTime } from "@/lib/i18n/format.lib";
import { readPrivate, useLive } from "@/lib/live.client";
import { aboutAt, lastSeq, lastTheirs, withNews, withOlder } from "@/lib/thread.lib";
import { ChatMenu } from "./chat-menu.client";
import { Composer } from "./composer.client";

/** One conversation, kept up to date while it is on the screen. */
export function Thread({ first }: { first: ChatState }) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const [chat, setChat] = useState(first);
  const [loading, setLoading] = useState(false);
  // What the checks between two renders work from.
  const now = useRef(first);
  const read = useRef(0);
  const turn = useRef<{ busy: boolean; again: boolean }>({ busy: false, again: false });
  const path = `/api/chats/${first.id}`;
  const show = (next: ChatState) => {
    now.current = next;
    setChat(next);
  };

  const check = async () => {
    // A signal while one check runs means one more after it.
    if (turn.current.busy) return void (turn.current.again = true);
    turn.current.busy = true;
    do {
      turn.current.again = false;
      const news = await readPrivate<ChatState>(`${path}?after=${lastSeq(now.current.messages)}`);
      if (!news) break;
      show(withNews(now.current, news));
      if (news.messages.length === CHAT_PAGE_SIZE) turn.current.again = true;
    } while (turn.current.again);
    turn.current.busy = false;
    const seen = lastTheirs(now.current.messages);
    if (seen > read.current && !document.hidden) {
      read.current = seen;
      void readChat(first.id, seen).catch(() => (read.current = 0));
    }
  };
  useLive(() => void check(), 5_000);

  const loadOlder = async () => {
    setLoading(true);
    const older = await readPrivate<ChatState>(`${path}?before=${now.current.messages[0]?.seq ?? 1}`);
    if (older) show(withOlder(now.current, older));
    setLoading(false);
  };

  const { person, messages, stopped } = chat;
  const name = person.name ?? t("someone");
  const lastMine = messages.findLast(({ mine }) => mine);
  return (
    <section aria-label={t("with", { name })} className="flex h-full min-h-0 flex-col">
      <header className="flex h-[64px] shrink-0 items-center gap-3 border-b border-(--s-line) bg-(--s-surface) px-4 max-[1020px]:ps-1.5 min-[1021px]:rounded-se-3xl">
        <IconButton asChild className="size-11 min-[1021px]:hidden">
          <Link href="/dashboard/messages" aria-label={t("back")}>
            <ArrowRight aria-hidden className="ltr:rotate-180" />
          </Link>
        </IconButton>
        <Avatar name={name} src={freelancerImageUrl(person.photoPath)} size={40} />
        <h1 className="min-w-0 flex-1 truncate text-[15px] font-bold text-(--s-ink)">
          {person.username ? (
            <Link href={`/freelancers/${person.username}`} className="hover:underline">
              <bdi>{name}</bdi>
            </Link>
          ) : (
            <bdi>{name}</bdi>
          )}
        </h1>
        <ChatMenu conversationId={chat.id} name={name} blocked={stopped === "blocked_by_me"} onChange={() => void check()} />
      </header>

      {/* Reversed, so it opens at the newest message and stays there without any script. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain" tabIndex={0} role="log" aria-label={t("messages")}>
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-1.5 px-4 py-5">
          {chat.more && (
            <Button variant="mini" size="sm" className="mb-3 self-center" disabled={loading} aria-busy={loading} onClick={() => void loadOlder()}>
              {t("older")}
            </Button>
          )}
          {messages.map((message, index) => {
            const date = formatDate(message.at, locale);
            const before = messages[index - 1];
            return (
              <Fragment key={message.id}>
                {(!before || formatDate(before.at, locale) !== date) && <p className="my-3 text-center text-[11.5px] font-semibold text-(--s-subtle)">{date}</p>}
                <Bubble message={message} about={aboutAt(messages, index)} gap={before !== undefined && before.mine !== message.mine} locale={locale} />
              </Fragment>
            );
          })}
          {lastMine && lastMine.seq === lastSeq(messages) && (
            <p className="flex items-center gap-1 self-end text-[11px] text-(--s-subtle)">
              {lastMine.seq <= chat.otherRead ? <CheckCheck aria-hidden className="size-3.5" /> : <Check aria-hidden className="size-3.5" />}
              {t(lastMine.seq <= chat.otherRead ? "seen" : "sent")}
            </p>
          )}
        </div>
      </div>

      {stopped ? <p className="border-t border-(--s-line) bg-(--s-surface) px-4 py-5 text-center text-[13px] text-(--s-muted)">{t(`stopped.${stopped}`)}</p> : <Composer to={{ conversationId: chat.id }} deal={chat.deal} onSent={() => void check()} />}
    </section>
  );
}

function Bubble({ message, about, gap, locale }: { message: ChatMessage; about: ChatMessage["about"]; gap: boolean; locale: string }) {
  const t = useTranslations("chat");
  const { mine, body, files, at } = message;
  const pictures = files.filter(isTalentImage);
  return (
    <article className={cn("flex max-w-[82%] flex-col gap-1.5", mine ? "items-end self-end" : "items-start self-start", gap && "mt-2")}>
      <span className="sr-only">{t(mine ? "fromYou" : "fromThem")}</span>
      {about && (
        <p className="max-w-full truncate text-xs text-(--s-subtle)">
          {t(`about.${about.kind}`)}{" "}
          {about.href ? (
            <Link href={about.href} className="font-semibold text-(--s-link) hover:underline">
              <bdi>{about.title}</bdi>
            </Link>
          ) : (
            <bdi className="font-semibold">{about.title}</bdi>
          )}
        </p>
      )}
      {pictures.map((picture) => (
        <a key={picture.id} href={talentFileUrl(picture.id)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl border border-(--s-line) bg-(--s-tint)">
          {/* A private picture: next/image would need a public address. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={talentFileUrl(picture.id)} alt={picture.name} loading="lazy" className="h-52 w-auto max-w-full min-w-28 object-contain" />
        </a>
      ))}
      <FileList files={files.filter((file) => !isTalentImage(file))} className={mine ? "justify-end" : undefined} />
      {body && (
        <p dir="auto" className={cn("max-w-full rounded-2xl px-3.5 py-2 text-sm leading-[1.7] [overflow-wrap:anywhere] whitespace-pre-wrap", mine ? "rounded-ee-md bg-primary text-primary-foreground" : "rounded-es-md border border-(--s-line) bg-(--s-surface) text-(--s-text)")}>
          {body}
        </p>
      )}
      <time dateTime={at} className="px-1 text-[11px] text-(--s-subtle)">
        {formatTime(at, locale)}
      </time>
    </article>
  );
}
