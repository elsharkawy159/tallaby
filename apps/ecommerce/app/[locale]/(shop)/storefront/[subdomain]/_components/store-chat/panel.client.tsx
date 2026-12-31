"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { RotateCcw, X } from "lucide-react";
import { ChatView, createChatStore, useMediaQuery, type AiChatStore } from "@workspace/ai-chat-ui";
import type { ChatOpening } from "@/lib/store-chat/chat-opening.types";
import type { LauncherSettings } from "@/lib/store-chat/launcher.server";
import { Link } from "@/i18n/navigation";
import { ContactCard, DeliveryCard, ProductCards, WhatsAppLink } from "./answer-cards.client";
import { chatTransport, openChat, toMessages, withTurnId, type ShownReply } from "./chat-client.lib";
import type { LauncherLabels } from "./launcher.client";
import { chatLabels, chatText, replyText, type ChatText } from "./texts.lib";

const MESSAGE_MAX = 1000;

/** The shared chat's colours, from the store's own. */
const TOKENS = {
  "--s-surface": "var(--sf-paper)",
  "--s-ink": "var(--sf-ink)",
  "--s-muted": "var(--sf-muted)",
  "--s-subtle": "var(--sf-muted)",
  "--s-line": "var(--sf-line)",
  "--s-field": "color-mix(in oklab, var(--sf-ink) 45%, var(--sf-paper))",
  "--s-primary": "var(--sf-chat-bg)",
  "--primary": "var(--sf-chat-bg)",
  "--primary-foreground": "var(--sf-chat-ink)",
} as React.CSSProperties;

type Ready = { opening: ChatOpening; chat: AiChatStore<ShownReply>; t: ChatText };

/** On phones the keyboard makes the visible page smaller: the sheet keeps to what is left, so the message box stays in view. */
function useVisibleHeight(active: boolean) {
  const [box, setBox] = useState<{ height: number; top: number } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const read = () => setBox({ height: viewport.height, top: viewport.offsetTop });
    read();
    viewport.addEventListener("resize", read);
    viewport.addEventListener("scroll", read);
    return () => {
      viewport.removeEventListener("resize", read);
      viewport.removeEventListener("scroll", read);
    };
  }, [active]);
  return active ? box : null;
}

/**
 * The chat window: a full sheet on phones, a 380 px panel on larger screens. A
 * native dialog, so on phones the browser keeps the focus inside it and closes
 * it with Esc or Back. Each message reads in its own direction: a shopper may
 * write Arabic on an English page.
 */
export default function ChatPanel({ open, onClose, side, labels }: { open: boolean; onClose: () => void; side: LauncherSettings["side"]; labels: LauncherLabels }) {
  const locale = useLocale();
  const chatLocale = locale === "ar" ? "ar" : "en";
  const phone = useMediaQuery("(max-width: 767px)");
  const dialog = useRef<HTMLDialogElement>(null);
  const visible = useVisibleHeight(open && phone);
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    openChat(locale, abort.signal)
      .then((opening) => {
        const t = chatText(locale, opening.texts);
        const hasContact = opening.contact !== null;
        const chat = createChatStore<ShownReply>({
          transport: chatTransport(chatLocale),
          onResult: (reply) => ({ text: replyText(reply, t, hasContact) }),
          beforeTurn: async (turn) => withTurnId(turn),
          historyTurns: 0,
          maxHistoryText: 0,
          maxMessage: MESSAGE_MAX,
        });
        chat.store.setState({ messages: toMessages(opening.turns, (reply) => replyText(reply, t, hasContact)) });
        setReady({ opening, chat, t });
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => abort.abort();
  }, [locale, chatLocale, attempt]);

  useEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    if (phone) element.showModal();
    else element.show();
    const root = document.documentElement;
    const overflow = root.style.overflow;
    if (phone) root.style.overflow = "hidden";
    return () => {
      element.close();
      root.style.overflow = overflow;
    };
  }, [open, phone]);

  // With a keyboard the shopper can type at once. On phones that would hide the first screen behind the keys.
  useEffect(() => {
    if (open && !phone && ready) dialog.current?.querySelector("textarea")?.focus();
  }, [open, phone, ready]);

  const close = () => {
    ready?.chat.stop();
    onClose();
  };

  return (
    <dialog
      ref={dialog}
      aria-label={ready ? ready.opening.name || ready.t("title") : labels.open}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !phone) close();
      }}
      style={{ ...TOKENS, ...(phone ? { height: visible?.height ?? "100dvh", top: visible?.top ?? 0 } : { [side]: 24, bottom: "var(--sf-chat-bottom)", height: "min(620px, calc(100dvh - var(--sf-chat-bottom) - 24px))" }) }}
      className="fixed inset-auto z-[47] m-0 max-h-none max-w-none flex-col overflow-hidden border-(--s-line) bg-(--s-surface) p-0 text-(--s-ink) [&_.whitespace-pre-wrap]:[unicode-bidi:plaintext] open:flex max-md:inset-x-0 max-md:w-full md:w-[380px] md:rounded-2xl md:border md:shadow-2xl"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-(--s-line) py-2 ps-4 pe-2">
        <div className="min-w-0 flex-1">
          {ready && (
            <>
              <h2 className="truncate text-base font-bold">{ready.opening.name || ready.t("title")}</h2>
              <p className="text-xs text-(--s-muted)">{ready.t("isAi")}</p>
            </>
          )}
        </div>
        <button type="button" onClick={close} aria-label={labels.close} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-(--sf-shelf) focus-visible:outline-2 focus-visible:outline-(--s-primary)">
          <X className="size-5" aria-hidden />
        </button>
      </header>
      {ready ? (
        <OpenChat {...ready} locale={locale} onLeave={phone ? close : () => {}} />
      ) : (
        <div className="grid flex-1 place-items-center p-6 text-center text-sm">
          {failed ? (
            <button type="button" onClick={() => {
                setFailed(false);
                setAttempt((count) => count + 1);
              }} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-(--s-line) px-4 font-semibold">
              <RotateCcw className="size-4" aria-hidden />
              {labels.failed}
            </button>
          ) : (
            <span role="status" aria-busy className="size-6 animate-spin rounded-full border-2 border-(--s-line) border-t-(--s-primary) motion-reduce:animate-none" />
          )}
        </div>
      )}
    </dialog>
  );
}

function OpenChat({ opening, chat, t, locale, onLeave }: Ready & { locale: string; onLeave: () => void }) {
  const { contact, buttons, closed, credit, welcome } = opening;
  const whatsapp = <WhatsAppLink contact={contact}>{t("whatsapp")}</WhatsAppLink>;
  const labels = useMemo(
    () => ({
      ...chatLabels(t),
      error: (key: string) => (
        <span className="flex flex-col gap-2">
          {t(key === "later" || key === "off" ? key : "failed")}
          <WhatsAppLink contact={contact}>{t("whatsapp")}</WhatsAppLink>
        </span>
      ),
    }),
    [t, contact],
  );

  const questions = buttons.length > 0 && (
    <ul aria-label={t("questions")} className="flex flex-col items-start gap-2">
      {buttons.map(({ id, question }) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => void chat.send(question, { buttonId: id })}
            className="min-h-11 cursor-pointer rounded-2xl border border-(--s-line) px-4 py-2 text-start text-sm hover:border-(--s-primary) focus-visible:outline-2 focus-visible:outline-(--s-primary)"
          >
            {question}
          </button>
        </li>
      ))}
    </ul>
  );

  const renderExtra = (reply: ShownReply) => {
    if (reply.kind === "ai") {
      return (
        <>
          <ProductCards products={reply.products} locale={locale} t={t} onOpen={onLeave} />
          <DeliveryCard delivery={reply.delivery} locale={locale} t={t} />
          {reply.handoff && whatsapp}
        </>
      );
    }
    if (reply.kind === "closed") {
      return (
        <>
          {whatsapp}
          {questions}
        </>
      );
    }
    if (reply.kind === "saved") return null;
    if (reply.code === "contact") return <ContactCard contact={contact} t={t} />;
    if (reply.code === "human") return whatsapp;
    if (reply.code !== "order_status") return null;
    return (
      <>
        <Link href="/orders" onClick={onLeave} className="flex min-h-11 w-72 max-w-full items-center justify-center rounded-xl border border-(--s-line) px-4 text-sm font-semibold hover:border-(--s-primary)">
          {t("myOrders")}
        </Link>
        {whatsapp}
      </>
    );
  };

  return (
    <>
      <ChatView
        store={chat}
        labels={labels}
        dir={locale === "ar" ? "rtl" : "ltr"}
        renderExtra={renderExtra}
        retryable={(error) => error !== "later" && error !== "off"}
        composerSlot={<span className="text-[11px] text-(--s-muted)">{t("canBeWrong")}</span>}
        emptyState={
          <div className="flex flex-col gap-4 text-sm leading-relaxed">
            <p>{closed ? t(contact ? "closed" : "closedNoContact") : welcome || t("welcome")}</p>
            {closed && whatsapp}
            {questions}
            <p className="text-xs text-(--s-muted)">{t("notice")}</p>
          </div>
        }
      />
      {credit && (
        <a href="https://tallaby.com" target="_blank" rel="noopener noreferrer" className="shrink-0 pb-2 text-center text-[11px] text-(--s-muted) hover:underline">
          {t("credit")}
        </a>
      )}
    </>
  );
}
