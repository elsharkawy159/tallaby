"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, BookOpen, SquarePen, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { docsUrl } from "@workspace/lib/docs/docs-links";
import { pageDocsPath } from "@/lib/docs/page-help.lib";
import { DRAWER_SWIPE_IGNORE, useDrawerSwipe } from "@/components/dashboard/use-drawer-swipe.client";
import { usePathname } from "@/i18n/navigation";
import { AI_POINTS_ADDED_EVENT, askForAiPoints } from "@/lib/billing/ai-points.lib";
import { MATE_LIMITS, type MateErrorCode, type MateFeedbackResponse, type MateLocale, type MateResponse } from "@/lib/mate/mate.dto";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/stores/sidebar.store";
import {
  MATE_COUNTER_FROM,
  loadMateChat,
  mateHistory,
  mateStoreId,
  newMateMessageId,
  saveMateChat,
  type MateChatMessage,
  type MateFeedbackValue,
} from "./mate-chat.lib";
import { MateMessages } from "./mate-messages.client";
import { mateReadyLinks, mateReadyQuestionsFor, type MateReadyQuestion } from "./mate-ready-questions.lib";
import { MateMark } from "./mate-mark";

/** The shell's desktop breakpoint (MainContentWrapper, the sidebar). */
const DESKTOP_QUERY = "(min-width: 1021px)";

function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP_QUERY).matches, () => true);
}

/** Phones: how much of the layout viewport the on-screen keyboard covers, so the input stays above it. */
function useKeyboardInset(active: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [active]);
  return active ? inset : 0;
}

/** The sidebar drawer's swipe exceptions, except that a drag may start on Mate's own panel (a dialog on phones). */
const MATE_SWIPE_IGNORE = DRAWER_SWIPE_IGNORE.map((selector) => (selector === "[role=dialog]" ? "[role=dialog]:not([data-mate-panel])" : selector)).join(",");

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

type Props = {
  open: boolean;
  onClose: () => void;
  /** AI credits left; null when credits don't apply (before the USD switch) or couldn't be read. */
  initialPoints: number | null;
  selectedStoreId: string | null;
};

/**
 * Tallaby Mate's panel (ROADMAP.md F-135d, docs/plans/tallaby-mate.md §2),
 * loaded on the first open, the mirror of the sidebar: a full-height column on
 * the frame colour at the end side. Desktop: beside the page, which stays one
 * rounded card between the sidebar and Mate (MainContentWrapper makes room).
 * Phones and tablets: a push drawer from the end edge; the page slides toward
 * the start as a rounded card. Slide, card and swipe: app/globals.css
 * "Tallaby Mate's panel" and use-drawer-swipe.client.ts. The chat is kept in
 * sessionStorage.
 */
export function MatePanel({ open, onClose, initialPoints, selectedStoreId }: Props) {
  const t = useTranslations("mate");
  const locale = useLocale() as MateLocale;
  const pathname = usePathname() ?? "/";
  const isDesktop = useIsDesktop();
  const titleId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const sidebarDrawerOpen = useSidebarStore((state) => state.isMobileOpen);
  const setSidebarDrawerOpen = useSidebarStore((state) => state.setMobileOpen);

  // The panel mounts on the first open, with data-mate-drawer still unset: settle its
  // closed position first, so it slides in instead of appearing.
  useLayoutEffect(() => {
    panelRef.current?.getBoundingClientRect();
  }, []);
  // data-mate-drawer on <html> mirrors `open`; a swipe toward the end closes it on phones.
  useDrawerSwipe({
    drawerRef: panelRef,
    open,
    setOpen: (next) => {
      if (!next) onClose();
    },
    side: "end",
    stateKey: "mateDrawer",
    draggingKey: "mateDragging",
    progressVar: "--mate-p",
    openBySwipe: false,
    ignoreSelector: MATE_SWIPE_IGNORE,
  });
  // One drawer at a time: opening Mate closes the sidebar drawer, and the other way round on phones.
  useEffect(() => {
    if (open) setSidebarDrawerOpen(false);
  }, [open, setSidebarDrawerOpen]);
  useEffect(() => {
    if (sidebarDrawerOpen && !isDesktop) onClose();
  }, [sidebarDrawerOpen, isDesktop, onClose]);

  const [messages, setMessages] = useState<MateChatMessage[]>(() => loadMateChat(sessionStore()));
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [points, setPoints] = useState<number | null>(initialPoints);
  /** The new AI answer being shown word by word (never a restored or ready answer). */
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const keyboard = useKeyboardInset(open && !isDesktop);

  const pointsApply = points !== null;
  const storeId = mateStoreId(pathname, selectedStoreId);
  const chips = mateReadyQuestionsFor(pathname);
  const pageGuide = pageDocsPath(pathname);

  // A fresh value from the server (the layout re-rendered) wins over the one kept here.
  const [seenInitial, setSeenInitial] = useState(initialPoints);
  if (seenInitial !== initialPoints) {
    setSeenInitial(initialPoints);
    setPoints(initialPoints);
  }
  // Closing the panel mid-reveal shows the whole answer.
  if (!open && revealingId) setRevealingId(null);
  useEffect(() => saveMateChat(sessionStore(), messages), [messages]);

  useEffect(() => {
    const onAdded = (event: Event) => {
      const total = (event as CustomEvent<number>).detail;
      if (typeof total === "number") setPoints(total);
    };
    window.addEventListener(AI_POINTS_ADDED_EVENT, onAdded);
    return () => window.removeEventListener(AI_POINTS_ADDED_EVENT, onAdded);
  }, []);

  // Focus the input on open. Phones: the page under the drawer doesn't scroll.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
    if (isDesktop) return () => cancelAnimationFrame(frame);
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      root.style.overflow = previous;
    };
  }, [open, isDesktop]);

  // Keep the newest message in view.
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: "end", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [messages, pending, open]);

  // While an answer is shown word by word, stay at the bottom unless the seller scrolled up.
  const followReveal = useCallback(() => {
    const box = scrollRef.current;
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 96) box.scrollTop = box.scrollHeight;
  }, []);
  const endReveal = useCallback(() => setRevealingId(null), []);

  /** A server answer: shown word by word, unless the seller asked for less motion. */
  const appendAnswer = (message: Extract<MateChatMessage, { role: "mate" }>) => {
    setMessages((current) => [...current, message]);
    if (!prefersReducedMotion()) setRevealingId(message.id);
  };

  const append = useCallback((...next: MateChatMessage[]) => setMessages((current) => [...current, ...next]), []);

  const fail = (question: string, code: MateErrorCode | "network") => append({ id: newMateMessageId(), role: "error", code, question });

  const ask = async (raw: string) => {
    const question = raw.trim().slice(0, MATE_LIMITS.maxMessageLength);
    if (!question || pending) return;
    const history = mateHistory(messages);
    setRevealingId(null);
    append({ id: newMateMessageId(), role: "user", text: question });
    setDraft("");
    setPending(true);
    try {
      const response = await fetch("/api/mate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          history,
          pagePath: pathname.slice(0, MATE_LIMITS.maxPagePathLength),
          ...(storeId && { storeId }),
          locale,
        }),
      });
      const data = (await response.json().catch(() => null)) as MateResponse | null;
      if (data?.ok) {
        appendAnswer({
          id: newMateMessageId(),
          role: "mate",
          text: data.answer,
          links: data.links,
          questionId: data.questionId,
          needsHuman: data.needsHuman,
          ...(data.showWhatsApp && { showWhatsApp: true }),
          ...(data.health && { health: data.health }),
        });
        if (typeof data.creditsRemaining === "number") setPoints(data.creditsRemaining);
      } else {
        const code = data?.error ?? "failed";
        // The one "out of AI points" pop-up, as every other AI button.
        if (code === "noCredits") void askForAiPoints();
        fail(question, code);
      }
    } catch {
      fail(question, "network");
    } finally {
      setPending(false);
    }
  };

  const askHealth = async (question: string) => {
    setRevealingId(null);
    append({ id: newMateMessageId(), role: "user", text: question });
    if (!storeId) {
      append({ id: newMateMessageId(), role: "mate", text: t("needStore"), links: [], questionId: null, needsHuman: false });
      return;
    }
    setPending(true);
    try {
      const response = await fetch(`/api/mate/health?${new URLSearchParams({ storeId, locale })}`, { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as MateResponse | null;
      if (data?.ok) {
        appendAnswer({
          id: newMateMessageId(),
          role: "mate",
          text: data.answer,
          links: data.links,
          questionId: data.questionId,
          needsHuman: false,
          ...(data.health && { health: data.health }),
        });
      } else fail(question, data?.error ?? "failed");
    } catch {
      fail(question, "network");
    } finally {
      setPending(false);
    }
  };

  /** A ready question: its written answer at once, no network call (the health card reads the free health route). */
  const pickReady = (entry: MateReadyQuestion) => {
    if (pending) return;
    const question = entry.question[locale];
    if (entry.health) {
      void askHealth(question);
      return;
    }
    // A ready answer is written already: it shows at once.
    setRevealingId(null);
    append(
      { id: newMateMessageId(), role: "user", text: question },
      {
        id: newMateMessageId(),
        role: "mate",
        text: entry.answer[locale],
        links: mateReadyLinks(entry, { locale, storeId }),
        questionId: null,
        needsHuman: false,
      },
    );
  };

  const sendFeedback = (messageId: string, value: MateFeedbackValue) => {
    const target = messages.find((message) => message.id === messageId);
    if (!target || target.role !== "mate" || !target.questionId) return;
    const previous = target.feedback;
    const set = (feedback: MateFeedbackValue | undefined) =>
      setMessages((current) => current.map((message) => (message.id === messageId && message.role === "mate" ? { ...message, feedback } : message)));
    set(value);
    void fetch("/api/mate/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: target.questionId, value }),
    })
      .then((response) => response.json() as Promise<MateFeedbackResponse>)
      .then((result) => {
        if (!result.ok) set(previous);
      })
      .catch(() => set(previous));
  };

  const newChat = () => {
    if (pending) return;
    setRevealingId(null);
    setMessages([]);
    setDraft("");
    inputRef.current?.focus();
  };

  // Phones: a page link closes the drawer, so the page shows. Desktop: Mate stays beside it.
  const onNavigate = () => {
    if (!isDesktop) onClose();
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };

  const onInputKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, Shift + Enter is a new line; never while an IME is composing.
    if (event.key !== "Enter" || event.shiftKey || composing.current || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void ask(draft);
  };

  const onPanelKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !event.nativeEvent.isComposing) {
      event.stopPropagation();
      onClose();
    }
  };

  // The input grows with its text, up to about six lines.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 148)}px`;
  }, [draft]);

  const empty = messages.length === 0;
  const length = draft.length;

  return (
    <>
      {/* Phones: a clear layer over the pushed page; a tap on its visible edge closes Mate (as the sidebar drawer's). */}
      <div
        aria-hidden
        onClick={onClose}
        className={cn("fixed inset-0 z-40 touch-pan-y min-[1021px]:hidden print:hidden", !open && "pointer-events-none")}
      />
      {/* Phones: the frame around the pushed page, so it reads as a rounded card on Mate's colour
          (MainContentWrapper's [data-drawer-card], mirrored). z-[45]: over the page and the bottom nav, under Mate. */}
      <div
        aria-hidden
        data-mate-card
        data-dark-frame
        className="pointer-events-none fixed inset-y-3 start-0 z-[45] w-screen rounded-3xl border border-(--s-line) shadow-[0_0_28px_rgb(13_55_67/0.1),0_0_0_100vmax_var(--s-frame)] min-[1021px]:hidden print:hidden"
      />
      <div
        role={isDesktop ? "complementary" : "dialog"}
        aria-modal={!isDesktop && open ? true : undefined}
        aria-labelledby={titleId}
        ref={panelRef}
        data-mate-panel
        data-dark-frame
        data-open={open || undefined}
        inert={!open}
        onKeyDown={onPanelKey}
        style={isDesktop ? undefined : { bottom: keyboard }}
        className={cn(
          // The sidebar's look at the end side: the frame colour, no border, radius or shadow.
          // Phones and tablets: a push drawer, min(92vw, 400px) (--mate-w), over the tap layer and the card.
          "fixed inset-y-0 end-0 z-50 flex w-(--mate-w) touch-pan-y flex-col overflow-hidden bg-(--s-frame) pt-[env(safe-area-inset-top)] print:hidden",
          // Desktop: 376px; the page's card and its frame end at this edge (MainContentWrapper).
          // z-[38]: above the frame's paint (z-35), under the sidebar (z-40).
          "min-[1021px]:z-[38] min-[1021px]:w-[376px] min-[1021px]:pt-0",
        )}
      >
        <header className="flex h-[60px] shrink-0 items-center gap-2.5 px-4 min-[601px]:h-[68px]">
          <MateMark className="size-8" />
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="m-0 truncate text-[15px] font-bold leading-tight text-(--s-ink)">
              {t("panel.title")}
            </h2>
            {pointsApply && <p className="m-0 mt-0.5 text-xs text-(--s-muted)">{t("panel.points", { count: points })}</p>}
          </div>
          <button
            type="button"
            onClick={newChat}
            disabled={empty || pending}
            aria-label={t("panel.newChat")}
            title={t("panel.newChat")}
            className="grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink) disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
          >
            <SquarePen aria-hidden className="size-[18px]" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("panel.close")}
            title={t("panel.close")}
            className="grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink)"
          >
            <X aria-hidden className="size-[18px]" />
          </button>
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-3">
          {empty ? (
            <div>
              <MateMark className="size-11" />
              <p className="m-0 mt-4 text-lg font-bold text-(--s-ink)">{t("panel.welcomeTitle")}</p>
              <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-(--s-muted)">{t("panel.welcomeBody")}</p>
              {/* This page's guide (F-145g): the header's "?" opens Mate, so its docs page stays one tap away. */}
              {pageGuide && (
                <a
                  href={docsUrl(pageGuide, locale)}
                  target="_blank"
                  rel="noopener"
                  className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-[13px] font-bold text-(--s-link) hover:underline"
                >
                  <BookOpen aria-hidden className="size-4 shrink-0" />
                  {t("panel.pageGuide")}
                </a>
              )}
            </div>
          ) : (
            <MateMessages
              messages={messages}
              pending={pending}
              revealingId={revealingId}
              onRevealStep={followReveal}
              onRevealDone={endReveal}
              onFeedback={sendFeedback}
              onNavigate={onNavigate}
            />
          )}
          {empty && chips.length > 0 && (
            <div className="mt-7">
              <p className="m-0 mb-2.5 text-xs font-semibold text-(--s-subtle)">{t("panel.tryAsking")}</p>
              <ul className="m-0 flex list-none flex-col items-start gap-2 p-0">
                {chips.map((entry) => (
                  <li key={entry.id} className="max-w-full">
                    <button
                      type="button"
                      onClick={() => pickReady(entry)}
                      disabled={pending}
                      className="max-w-full cursor-pointer rounded-2xl border border-(--s-field) bg-(--s-surface) px-3.5 py-2 text-start text-[13.5px] font-medium leading-snug text-(--s-text) transition-colors hover:border-(--s-outline-hover) hover:bg-(--s-hover) disabled:cursor-default"
                    >
                      {entry.question[locale]}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={onSubmit} className="shrink-0 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-3">
          <div className="flex items-end gap-2 rounded-[20px] border border-(--s-field) bg-(--s-surface) p-1.5 ps-3.5 transition-colors focus-within:border-(--s-primary) focus-within:shadow-[0_0_0_4px_var(--s-focus-soft)]">
            <textarea
              ref={inputRef}
              rows={2}
              value={draft}
              maxLength={MATE_LIMITS.maxMessageLength}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onInputKey}
              onCompositionStart={() => (composing.current = true)}
              onCompositionEnd={() => (composing.current = false)}
              autoFocus={true}
              placeholder={t("panel.placeholder")}
              aria-label={t("panel.placeholder")}
              enterKeyHint="send"
              className="max-h-[148px] min-h-9 flex-1 resize-none border-0 bg-transparent py-2 text-[16px] leading-snug text-(--s-ink) outline-none placeholder:text-(--s-placeholder) min-[1021px]:text-[14px]"
            />
            <button
              type="submit"
              disabled={!draft.trim() || pending}
              aria-label={t("panel.send")}
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-(--s-solid) text-(--s-solid-fg) transition-[background-color,opacity] hover:bg-(--s-solid-hover) disabled:cursor-default disabled:opacity-35"
            >
              <ArrowUp aria-hidden className="size-[18px]" />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-3 px-1 text-[11px] leading-snug tracking-tight text-(--s-subtle) text-center">
            <span className="min-w-0 flex-1 truncate max-[1020px]:hidden">{t("panel.hintKeys")}</span>
            {length >= MATE_COUNTER_FROM && (
              <span className={cn("ms-auto shrink-0 tabular-nums", length >= MATE_LIMITS.maxMessageLength && "font-semibold text-destructive")}>
                {t("panel.counter", { count: length, max: MATE_LIMITS.maxMessageLength })}
              </span>
            )}
          </div>
          <p className="m-0 mt-1.5 px-1 text-center text-[11px] leading-snug text-(--s-faint)">{t("panel.disclaimer")}</p>
        </form>
      </div>
    </>
  );
}
