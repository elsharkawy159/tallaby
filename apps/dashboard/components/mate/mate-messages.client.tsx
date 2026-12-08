"use client";

import { Fragment, useMemo } from "react";
import { ArrowUpRight, BookOpen, MessageCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getSupportWhatsAppUrl } from "@/lib/constants";
import type { MateLink } from "@/lib/mate/mate.dto";
import { cn } from "@/lib/utils";
import type { MateChatMessage, MateFeedbackValue } from "./mate-chat.lib";
import { MateHealthCard } from "./mate-health-card.client";
import { parseMateMarkdown, type MateLine } from "./mate-markdown.lib";

/** Error codes with copy of their own; the rest share "failed". */
const ERROR_KEYS = new Set(["noCredits", "rateLimited", "dailyLimit", "disabled", "tooLong", "unauthorized", "notFound", "timeout", "network"]);

/** The answer's text: paragraphs, lists and bold only, as React text (never HTML). */
export function MateAnswerText({ text }: { text: string }) {
  const blocks = useMemo(() => parseMateMarkdown(text), [text]);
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
    <div className="space-y-2.5 text-[14px] leading-relaxed text-(--s-text) [overflow-wrap:anywhere]">
      {blocks.map((block, index) => {
        if (block.kind === "ol") {
          return (
            <ol key={index} start={block.start} className="m-0 list-decimal space-y-1.5 ps-5 marker:font-semibold marker:text-(--s-subtle)">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="ps-0.5">
                  {line(item)}
                </li>
              ))}
            </ol>
          );
        }
        if (block.kind === "ul") {
          return (
            <ul key={index} className="m-0 list-disc space-y-1.5 ps-5 marker:text-(--s-subtle)">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="ps-0.5">
                  {line(item)}
                </li>
              ))}
            </ul>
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

const LINK_BUTTON =
  "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-(--s-field) bg-(--s-surface) px-3 py-1 text-[13px] font-semibold text-(--s-primary) no-underline transition-colors hover:border-(--s-outline-hover) hover:bg-(--s-hover)";

function MateLinks({ links, onNavigate }: { links: MateLink[]; onNavigate: () => void }) {
  const t = useTranslations("mate.panel");
  // The same page or guide twice (two docs pages, one dashboard page) shows once.
  const unique = links.filter((link, index) => links.findIndex((other) => other.href === link.href) === index);
  if (!unique.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {unique.map((link) =>
        link.kind === "page" ? (
          <Link key={link.href} href={link.href} onClick={onNavigate} className={LINK_BUTTON}>
            <ArrowUpRight aria-hidden className="size-3.5 rtl:-scale-x-100" />
            {t("openPage")}
          </Link>
        ) : (
          <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>
            <BookOpen aria-hidden className="size-3.5" />
            {t("readGuide")}
          </a>
        ),
      )}
    </div>
  );
}

function WhatsAppButton({ question }: { question: string }) {
  const t = useTranslations("mate.panel");
  return (
    <a
      href={getSupportWhatsAppUrl(t("whatsappMessage", { question: question.slice(0, 500) }))}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-full border border-(--s-whatsapp-line) bg-(--s-whatsapp-soft) px-3 py-1 text-[13px] font-semibold text-(--s-whatsapp-ink) no-underline transition-colors hover:border-(--s-whatsapp)"
    >
      <MessageCircle aria-hidden className="size-3.5" />
      {t("whatsapp")}
    </a>
  );
}

function Feedback({ value, onChange }: { value: MateFeedbackValue | undefined; onChange: (value: MateFeedbackValue) => void }) {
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
        className={cn(
          "grid size-7 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-(--s-subtle) transition-colors hover:bg-(--s-fill) hover:text-(--s-ink)",
          pressed && "bg-(--s-hover) text-(--s-primary) hover:text-(--s-primary)",
        )}
      >
        <Icon aria-hidden className="size-3.5" />
      </button>
    );
  };
  return (
    <div className="mt-2 flex items-center gap-0.5">
      {button(1)}
      {button(-1)}
      {value ? <span className="ms-1.5 text-xs text-(--s-subtle)">{t("feedbackThanks")}</span> : null}
    </div>
  );
}

export function MateMessages({
  messages,
  pending,
  onFeedback,
  onNavigate,
}: {
  messages: MateChatMessage[];
  pending: boolean;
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
  return (
    <ol aria-live="polite" aria-relevant="additions" aria-busy={pending} className="m-0 flex list-none flex-col gap-5 p-0">
      {messages.map((message, index) => {
        if (message.role === "user") {
          return (
            <li key={message.id} className="flex justify-end">
              <span className="sr-only">{t("you")}: </span>
              <p className="m-0 max-w-[85%] whitespace-pre-wrap rounded-[18px] rounded-ee-md bg-(--s-solid) px-3.5 py-2 text-[14px] leading-relaxed text-(--s-solid-fg) [overflow-wrap:anywhere]">
                {message.text}
              </p>
            </li>
          );
        }
        if (message.role === "error") {
          const key = ERROR_KEYS.has(message.code) ? message.code : "failed";
          return (
            <li key={message.id}>
              <p className="m-0 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-accent-ink">
                {t(`errors.${key}`)}
              </p>
              {message.code !== "noCredits" && <WhatsAppButton question={message.question} />}
            </li>
          );
        }
        return (
          <li key={message.id}>
            <span className="sr-only">{t("title")}: </span>
            <MateAnswerText text={message.text} />
            {message.health && <MateHealthCard health={message.health} onNavigate={onNavigate} />}
            <MateLinks links={message.links} onNavigate={onNavigate} />
            {message.needsHuman && <WhatsAppButton question={questions[index] ?? ""} />}
            {message.questionId && <Feedback value={message.feedback} onChange={(value) => onFeedback(message.id, value)} />}
          </li>
        );
      })}
      {pending && (
        <li aria-label={t("typing")} className="flex items-center gap-1 py-1">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              aria-hidden
              className="size-1.5 animate-bounce rounded-full bg-(--s-subtle) motion-reduce:animate-none"
              style={{ animationDelay: `${dot * 140}ms` }}
            />
          ))}
        </li>
      )}
    </ol>
  );
}
