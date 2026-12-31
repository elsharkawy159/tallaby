"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle, MessagesSquare } from "lucide-react";
import { toast } from "sonner";
import type { Paged, SellerConversation, SellerMessage, UnansweredQuestion } from "@workspace/chat-agent";
import { EmptyState, Modal, Row, Rows, SectionCard, Segmented, SellerButton, Tag, TextAction } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { TimeAgo } from "../time-ago.client";
import { AnswerModal } from "./answer-modal.client";
import type { ChatResult } from "./tallaby-chat.dto";
import { clearChatUnanswered, loadChatConversation, loadChatConversations, loadChatUnanswered } from "./tallaby-chat.server";

type Load<T> = (storeId: string, after: string | null) => Promise<ChatResult<Paged<T>>>;

/** A list that loads page by page. `items` is null until the first page is in. */
function usePages<T>(storeId: string, load: Load<T>) {
  const [page, setPage] = useState<{ items: T[] | null; next: string | null; failed: boolean }>({ items: null, next: null, failed: false });
  const [isLoading, startLoading] = useTransition();
  const read = useCallback(
    (after: string | null) =>
      startLoading(
        async () => {
          const result = await load(storeId, after);
          setPage((current) => (result.success ? { items: [...(after ? (current.items ?? []) : []), ...result.data.items], next: result.data.next, failed: false } : { ...current, failed: true }));
        },
        () => setPage((current) => ({ ...current, failed: true })),
      ),
    [load, startLoading, storeId],
  );
  useEffect(() => read(null), [read]);
  const drop = (match: (item: T) => boolean) => setPage((current) => ({ ...current, items: current.items?.filter((item) => !match(item)) ?? null }));
  return { ...page, isLoading, read, drop };
}

/** Shoppers' chats, and the questions the AI had no answer for. */
export function ChatConversations({ storeId, readOnly, startsUnanswered }: { storeId: string; readOnly: boolean; startsUnanswered: boolean }) {
  const t = useTranslations("tallabyChatApp.conversations");
  const [view, setView] = useState<"unanswered" | "all">(startsUnanswered ? "unanswered" : "all");
  const [open, setOpen] = useState<string | null>(null);
  return (
    <SectionCard icon={MessagesSquare} title={t("title")} description={t("description")}>
      <Segmented
        label={t("title")}
        value={view}
        onChange={setView}
        options={[
          { value: "unanswered", label: t("unanswered") },
          { value: "all", label: t("all") },
        ]}
      />
      {view === "all" ? <AllChats storeId={storeId} onOpen={setOpen} /> : <Unanswered storeId={storeId} readOnly={readOnly} onOpen={setOpen} />}
      {open && <Transcript key={open} storeId={storeId} id={open} onClose={() => setOpen(null)} />}
    </SectionCard>
  );
}

/** Loading, failed, empty, or the rows with "Show more". */
function PagedRows<T>({ pages, empty, emptyBody, children }: { pages: ReturnType<typeof usePages<T>>; empty: string; emptyBody: string; children: (item: T) => React.ReactNode }) {
  const t = useTranslations("tallabyChatApp.conversations");
  const { items, next, failed, isLoading, read } = pages;
  if (items === null && !failed) return <div className="h-40 animate-pulse rounded-2xl bg-(--s-fill)" role="status" aria-label={t("loading")} />;
  return (
    <>
      {items?.length === 0 && !next && <EmptyState icon={MessagesSquare} title={empty} description={emptyBody} />}
      {!!items?.length && <Rows>{items.map(children)}</Rows>}
      {failed && <p role="alert" className="text-center text-[13px] text-destructive">{t("failed")}</p>}
      {(failed || next) && (
        <SellerButton variant="outline" className="self-center" disabled={isLoading} onClick={() => read(items === null ? null : next)}>
          {isLoading && <LoaderCircle className="animate-spin" aria-hidden />}
          {t(failed ? "retry" : "more")}
        </SellerButton>
      )}
    </>
  );
}

function AllChats({ storeId, onOpen }: { storeId: string; onOpen: (id: string) => void }) {
  const t = useTranslations("tallabyChatApp.conversations");
  const pages = usePages<SellerConversation>(storeId, loadChatConversations);
  return (
    <PagedRows pages={pages} empty={t("allEmpty")} emptyBody={t("allEmptyBody")}>
      {({ id, firstQuestion, questions, lastMessageAt, needsHuman }) => (
        <Row
          key={id}
          title={
            <span className="flex flex-wrap items-center gap-2">
              <bdi className="line-clamp-1 min-w-0 break-words">{firstQuestion}</bdi>
              {needsHuman && <Tag tone="warning">{t("needsHuman")}</Tag>}
            </span>
          }
          description={
            <>
              {t("questions", { count: questions })} · <TimeAgo value={lastMessageAt} />
            </>
          }
          end={<TextAction onClick={() => onOpen(id)}>{t("open")}</TextAction>}
        />
      )}
    </PagedRows>
  );
}

function Unanswered({ storeId, readOnly, onOpen }: { storeId: string; readOnly: boolean; onOpen: (id: string) => void }) {
  const t = useTranslations("tallabyChatApp");
  const router = useRouter();
  const pages = usePages<UnansweredQuestion>(storeId, loadChatUnanswered);
  const [answering, setAnswering] = useState<UnansweredQuestion | null>(null);
  const [isClearing, startClearing] = useTransition();

  const clear = (turnId: string) =>
    startClearing(async () => {
      const result = await clearChatUnanswered(storeId, turnId);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      pages.drop((item) => item.turnId === turnId);
      router.refresh();
    });

  return (
    <>
      <PagedRows pages={pages} empty={t("conversations.unansweredEmpty")} emptyBody={t("conversations.unansweredEmptyBody")}>
        {(item) => (
          <Row
            key={item.turnId}
            className="max-[600px]:flex-wrap"
            title={<bdi className="break-words">{item.question}</bdi>}
            description={<TimeAgo value={item.at} />}
            end={
              <span className="flex flex-wrap gap-1">
                {!readOnly && <TextAction onClick={() => setAnswering(item)}>{t("conversations.answer")}</TextAction>}
                <TextAction onClick={() => onOpen(item.conversationId)}>{t("conversations.open")}</TextAction>
                {!readOnly && (
                  <TextAction disabled={isClearing} onClick={() => clear(item.turnId)}>
                    {t("conversations.dismiss")}
                  </TextAction>
                )}
              </span>
            }
          />
        )}
      </PagedRows>
      {answering && (
        <AnswerModal
          key={answering.turnId}
          storeId={storeId}
          entry={{ id: null, question: answering.question, answer: "", isButton: false }}
          onClose={() => setAnswering(null)}
          onSaved={() => {
            setAnswering(null);
            clear(answering.turnId);
          }}
        />
      )}
    </>
  );
}

function Transcript({ storeId, id, onClose }: { storeId: string; id: string; onClose: () => void }) {
  const t = useTranslations("tallabyChatApp.conversations");
  const [messages, setMessages] = useState<SellerMessage[] | "failed" | null>(null);
  useEffect(() => {
    let live = true;
    loadChatConversation(storeId, id)
      .then((result) => live && setMessages(result.success ? result.data : "failed"))
      .catch(() => live && setMessages("failed"));
    return () => {
      live = false;
    };
  }, [id, storeId]);

  const textOf = ({ kind, topic, body }: SellerMessage) =>
    body || (kind === "failed" ? t(topic === "closed" ? "closed" : "notAnswered") : topic && t.has(`ready.${topic}`) ? t(`ready.${topic}`) : "");

  return (
    <Modal open onOpenChange={(open) => !open && onClose()} title={t("one")} description={t("oneNote")} width={560}>
      {messages === null && <div className="h-40 animate-pulse rounded-2xl bg-(--s-fill)" role="status" aria-label={t("loading")} />}
      {messages === "failed" && <p role="alert" className="py-6 text-center text-[13px] text-destructive">{t("failed")}</p>}
      {Array.isArray(messages) && (
        <ol className="flex max-h-[60dvh] flex-col gap-3 overflow-y-auto pe-1" tabIndex={0} aria-label={t("one")}>
          {messages.map((message) => {
            const shopper = message.role === "user";
            return (
              <li key={`${message.turnId}-${message.role}`} className={cn("flex max-w-[85%] flex-col gap-1", shopper ? "self-start" : "items-end self-end")}>
                <small className="text-[11px] text-(--s-subtle)">
                  {t(shopper ? "shopper" : "assistant")} · <TimeAgo value={message.at} />
                </small>
                <p dir="auto" className={cn("whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13.5px] leading-[1.7] text-(--s-text)", shopper ? "bg-(--s-fill)" : "bg-primary-soft", message.kind === "failed" && "text-(--s-muted) italic")}>
                  {textOf(message)}
                </p>
                {message.products.length > 0 && <small className="text-pretty text-xs text-(--s-subtle)">{t("showed", { products: message.products.join(t("comma")) })}</small>}
              </li>
            );
          })}
        </ol>
      )}
    </Modal>
  );
}
