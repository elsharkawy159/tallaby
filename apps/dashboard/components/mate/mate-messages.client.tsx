"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, MessageCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { Link } from "@/i18n/navigation";
import { getSupportWhatsAppUrl } from "@/lib/constants";
import type { MateLink } from "@/lib/mate/mate.dto";
import { cn } from "@/lib/utils";
import type { MateChatMessage, MateFeedbackValue } from "./mate-chat.lib";
import { MateHealthCard } from "./mate-health-card.client";
import { MateMark } from "./mate-mark";
import { countMateWords, parseMateMarkdown, sliceMateBlocks, type MateBlock, type MateLine } from "./mate-markdown.lib";

/** Error codes with copy of their own; the rest share "failed". */
const ERROR_KEYS = new Set(["noCredits", "rateLimited", "dailyLimit", "disabled", "tooLong", "unauthorized", "notFound", "timeout", "network"]);

/** The reveal of a new answer: about 22 ms a word, never under 0.45 s or over 1.4 s. */
const REVEAL_MS_PER_WORD = 22;
const REVEAL_MIN_MS = 450;
const REVEAL_MAX_MS = 1400;

/** The answer as plain text, for copying and for screen readers. */
const plainAnswer = (text: string) => text.replace(/\*\*/g, "").trim();

function MateBlocks({ blocks }: { blocks: MateBlock[] }) {
  const line = (parts: MateLine) =>
    parts.map((part, index) =>
      part.bold ? (
        <strong key={index} className="font-semibold text-(--s-ink)">
          {part.text}
        </strong>
      ) : (
        <Fragment key={index}>{part.text}</Fragment>
      ),
    );
  return (
    <div className="space-y-3 text-[14.5px] leading-[1.75] text-(--s-text) [overflow-wrap:anywhere]">
      {blocks.map((block, index) => {
        if (block.kind === "ol" || block.kind === "ul") {
          const List = block.kind === "ol" ? "ol" : "ul";
          return (
            <List
              key={index}
              start={block.kind === "ol" ? block.start : undefined}
              className={cn(
                "m-0 space-y-1.5 ps-5",
                block.kind === "ol" ? "list-decimal marker:font-semibold marker:text-(--s-muted)" : "list-disc marker:text-(--s-subtle)",
              )}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="ps-1">
                  {line(item)}
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={index} className="m-0">
            {block.lines.map((parts, lineIndex) => (
              <Fragment key={lineIndex}>
                {lineIndex > 0 && <br />}
                {line(parts)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

/** The answer's text: paragraphs, lists and bold only, as React text (never HTML). */
export function MateAnswerText({ text }: { text: string }) {
  const blocks = useMemo(() => parseMateMarkdown(text), [text]);
  return <MateBlocks blocks={blocks} />;
}

/**
 * A new answer, shown word by word over the parsed blocks, so lists and bold
 * are right from the first word. Hidden from screen readers while it runs:
 * the live region in MateMessages reads the whole answer once, at the end.
 */
function RevealingAnswer({ text, onStep, onDone }: { text: string; onStep: () => void; onDone: () => void }) {
  const blocks = useMemo(() => parseMateMarkdown(text), [text]);
  const total = useMemo(() => countMateWords(blocks), [blocks]);
  const [shown, setShown] = useState(0);
  const callbacks = useRef({ onStep, onDone });
  useEffect(() => {
    callbacks.current = { onStep, onDone };
  });

  useEffect(() => {
    const duration = Math.min(REVEAL_MAX_MS, Math.max(REVEAL_MIN_MS, total * REVEAL_MS_PER_WORD));
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / duration);
      setShown(Math.ceil(total * progress));
      callbacks.current.onStep();
      if (progress < 1) frame = requestAnimationFrame(tick);
      else callbacks.current.onDone();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [total]);

  const visible = useMemo(() => sliceMateBlocks(blocks, shown), [blocks, shown]);
  return (
    <div aria-hidden>
      <MateBlocks blocks={visible} />
    </div>
  );
}

const ICON_BUTTON =
  "grid size-7 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-(--s-subtle) transition-colors hover:bg-(--s-fill) hover:text-(--s-ink) focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--s-primary)";

/** "Open the page" once (the first page link), then one numbered circle per docs page. */
function MateSources({ links, onNavigate }: { links: MateLink[]; onNavigate: () => void }) {
  const t = useTranslations("mate.panel");
  const page = links.find((link) => link.kind === "page");
  const docs = links.filter(
    (link, index): link is Extract<MateLink, { kind: "docs" }> => link.kind === "docs" && links.findIndex((other) => other.href === link.href) === index,
  );
  if (!page && !docs.length) return null;
  return (
    <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 motion-safe:animate-[ai-fade-up_.35s_ease-out_both]">
      {page && (
        <Link
          href={page.href}
          onClick={onNavigate}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-(--s-field) bg-(--s-surface) px-3 py-1 text-[13px] font-semibold text-(--s-ink) no-underline transition-colors hover:border-(--s-outline-hover) hover:bg-(--s-hover)"
        >
          <ArrowUpRight aria-hidden className="size-3.5 text-(--s-primary) rtl:-scale-x-100" />
          {t("openPage")}
        </Link>
      )}
      {docs.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-(--s-subtle)">{t("sources")}</span>
          <ul className="m-0 flex list-none items-center gap-1 p-0">
            {docs.map((link, index) => {
              const title = link.title || t("sourceUntitled");
              return (
                <li key={link.href}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={t("sourceLink", { n: index + 1, title })}
                        className="grid size-6 place-items-center rounded-full border border-(--s-field) bg-(--s-fill) text-[11px] font-semibold tabular-nums text-(--s-muted) no-underline transition-colors hover:border-(--s-primary) hover:bg-(--s-surface) hover:text-(--s-primary) focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--s-primary)"
                      >
                        {index + 1}
                      </a>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={6} className="max-w-60">
                      {title}
                    </TooltipContent>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Only under the reply to "talk to your team" (showWhatsApp), pre-filled with the seller's question. */
function WhatsAppButton({ question }: { question: string }) {
  const t = useTranslations("mate.panel");
  return (
    <a
      href={getSupportWhatsAppUrl(t("whatsappMessage", { question: question.slice(0, 500) }))}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-full border border-(--s-whatsapp-line) bg-(--s-whatsapp-soft) px-3 py-1 text-[13px] font-semibold text-(--s-whatsapp-ink) no-underline transition-colors hover:border-(--s-whatsapp) motion-safe:animate-[ai-fade-up_.35s_ease-out_both]"
    >
      <MessageCircle aria-hidden className="size-3.5" />
      {t("whatsapp")}
    </a>
  );
}

function CopyButton({ text }: { text: string }) {
  const t = useTranslations("mate.panel");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  const label = t(copied ? "copied" : "copy");
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        void navigator.clipboard
          ?.writeText(plainAnswer(text))
          .then(() => setCopied(true))
          .catch(() => {});
      }}
      className={ICON_BUTTON}
    >
      {copied ? <Check aria-hidden className="size-3.5 text-(--s-primary)" /> : <Copy aria-hidden className="size-3.5" />}
    </button>
  );
}

function FeedbackButtons({ value, onChange }: { value: MateFeedbackValue | undefined; onChange: (value: MateFeedbackValue) => void }) {
  const t = useTranslations("mate.panel");
  const button = (target: 1 | -1) => {
    const pressed = value === target;
    const Icon = target === 1 ? ThumbsUp : ThumbsDown;
    return (
      <button
        type="button"
        aria-pressed={pressed}
        aria-label={t(target === 1 ? "helpful" : "notHelpful")}
        title={t(target === 1 ? "helpful" : "notHelpful")}
        onClick={() => onChange(pressed ? 0 : target)}
        className={cn(ICON_BUTTON, pressed && "bg-(--s-hover) text-(--s-primary) hover:text-(--s-primary)")}
      >
        <Icon aria-hidden className="size-3.5" />
      </button>
    );
  };
  return (
    <>
      {button(1)}
      {button(-1)}
      {value ? <span className="ms-1 text-xs text-(--s-subtle)">{t("feedbackThanks")}</span> : null}
    </>
  );
}

export function MateMessages({
  messages,
  pending,
  revealingId,
  onRevealStep,
  onRevealDone,
  onFeedback,
  onNavigate,
}: {
  messages: MateChatMessage[];
  pending: boolean;
  /** The new answer being shown word by word; null when none is. */
  revealingId: string | null;
  onRevealStep: () => void;
  onRevealDone: () => void;
  onFeedback: (messageId: string, value: MateFeedbackValue) => void;
  onNavigate: () => void;
}) {
  const t = useTranslations("mate.panel");
  // The question each answer replies to, for its WhatsApp message.
  const questions = useMemo(() => {
    const result: string[] = [];
    for (const message of messages) result.push(message.role === "user" ? message.text : (result.at(-1) ?? ""));
    return result;
  }, [messages]);

  // Screen readers hear the newest answer or error once, whole, after its reveal.
  const last = messages.at(-1);
  const announcement =
    !last || last.id === revealingId
      ? ""
      : last.role === "mate"
        ? plainAnswer(last.text)
        : last.role === "error"
          ? t(`errors.${ERROR_KEYS.has(last.code) ? last.code : "failed"}`)
          : "";

  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <ol aria-busy={pending} className="m-0 flex list-none flex-col gap-6 p-0">
        {messages.map((message, index) => {
          if (message.role === "user") {
            return (
              <li key={message.id} className="flex justify-end ps-10">
                <span className="sr-only">{t("you")}: </span>
                <p className="m-0 max-w-full whitespace-pre-wrap rounded-[20px] rounded-ee-md bg-(--s-fill) px-3.5 py-2 text-[14px] leading-relaxed text-(--s-ink) [overflow-wrap:anywhere]">
                  {message.text}
                </p>
              </li>
            );
          }
          if (message.role === "error") {
            const key = ERROR_KEYS.has(message.code) ? message.code : "failed";
            return (
              <li key={message.id} className="flex gap-3">
                <MateMark className="mt-0.5 size-6" />
                <p className="m-0 min-w-0 flex-1 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-[13.5px] leading-relaxed text-accent-ink">
                  {t(`errors.${key}`)}
                </p>
              </li>
            );
          }
          const revealing = message.id === revealingId;
          return (
            <li key={message.id} className="group/answer flex gap-3">
              <MateMark className="mt-0.5 size-6" />
              <div className="min-w-0 flex-1">
                <span className="sr-only">{t("title")}: </span>
                {revealing ? (
                  <RevealingAnswer text={message.text} onStep={onRevealStep} onDone={onRevealDone} />
                ) : (
                  <>
                    <MateAnswerText text={message.text} />
                    {message.health && <MateHealthCard health={message.health} onNavigate={onNavigate} />}
                    <MateSources links={message.links} onNavigate={onNavigate} />
                    {message.showWhatsApp && <WhatsAppButton question={questions[index] ?? ""} />}
                    {/* Quiet actions: shown on hover or focus with a mouse, always on touch screens. */}
                    <div
                      className={cn(
                        "mt-2 -ms-1.5 flex items-center gap-0.5 transition-opacity duration-150",
                        // Once rated, the row stays, so the choice and the thanks stay in view.
                        !message.feedback &&
                          "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/answer:opacity-100 [@media(hover:hover)]:group-focus-within/answer:opacity-100",
                      )}
                    >
                      <CopyButton text={message.text} />
                      {message.questionId && <FeedbackButtons value={message.feedback} onChange={(value) => onFeedback(message.id, value)} />}
                    </div>
                  </>
                )}
              </div>
            </li>
          );
        })}
        {pending && (
          <li className="flex items-center gap-3">
            <MateMark className="size-6" />
            <span className="sr-only">{t("typing")}</span>
            <span aria-hidden className="flex items-center gap-1">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="size-1.5 rounded-full bg-(--s-subtle) motion-safe:animate-pulse"
                  style={{ animationDelay: `${dot * 180}ms` }}
                />
              ))}
            </span>
          </li>
        )}
      </ol>
    </>
  );
}
