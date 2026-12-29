"use client";

import { useLocale, useTranslations } from "next-intl";
import { freelancerPrice } from "@workspace/lib/freelancers";
import type { ChatCard } from "@workspace/lib/freelancers/server";
import { decideQuote, endRequest, withdrawQuote } from "@/actions/deals";
import { ActionButton } from "@/components/action-button.client";
import { QUOTE_TONES, REQUEST_TONES } from "@/components/deals/deal-states";
import type { QuoteStart } from "@/components/deals/quote-dialog.client";
import { Button, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/i18n/format.lib";
import type { ActionResult } from "@/lib/own-action.types";

type Props = {
  card: ChatCard;
  /** What it asks for or includes: the message's own text. */
  body: string;
  /** The conversation is stopped: it can only be read. */
  locked: boolean;
  onQuote: (start: QuoteStart) => void;
  onChange: () => void;
};

/** A service request or a quote inside a conversation, with what its reader can do now. */
export function DealCard({ card, body, locked, onQuote, onChange }: Props) {
  const t = useTranslations("deals");
  const tProposals = useTranslations("proposals");
  const tPublic = useTranslations("public");
  const locale = useLocale();
  // The card shows its new state at once, not at the next look.
  const then = (action: () => Promise<ActionResult>) => async () => {
    const result = await action();
    onChange();
    return result;
  };
  const { kind, title, mine, currency } = card;
  const amount = kind === "quote" ? card.price : card.budget;
  const quoted = kind === "request" && card.status === "open" && card.quoted;
  const late = kind === "quote" && card.status === "sent" && card.late;
  return (
    <div className="flex w-[min(440px,100%)] flex-col gap-3 rounded-2xl border border-(--s-line) bg-(--s-surface) p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-(--s-muted)">{t(`${kind}.label`)}</span>
        {kind === "request" ? <StatusBadge tone={REQUEST_TONES[card.status]}>{t(quoted ? "request.states.quoted" : `request.states.${card.status}`)}</StatusBadge> : <StatusBadge tone={late ? "muted" : QUOTE_TONES[card.status]}>{t(late ? "quote.states.late" : `quote.states.${card.status}`)}</StatusBadge>}
      </div>
      <b className="text-[15px] leading-[1.6] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
        <bdi>{title}</bdi>
      </b>
      <p dir="auto" className="text-sm leading-[1.7] [overflow-wrap:anywhere] whitespace-pre-wrap text-(--s-text)">
        {body}
      </p>
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-(--s-line-soft) pt-3 text-[13px] text-(--s-muted)">
        {kind === "request" && <span>{t("request.amount")}</span>}
        <b className={kind === "quote" ? "text-lg font-bold text-(--s-ink)" : "font-bold text-(--s-ink)"}>{amount ? freelancerPrice(amount, currency, locale) : t("request.noBudget")}</b>
        {kind === "quote" && <span>{tProposals("within", { days: tPublic("service.days", { days: card.deliveryDays }) })}</span>}
        {kind === "quote" && card.validUntil && <span>{tProposals("validTo", { date: formatDay(card.validUntil, locale) })}</span>}
      </p>
      {kind === "request" && card.status === "open" && (
        <div className="flex flex-wrap gap-2">
          {!mine && !locked && (
            <Button variant={quoted ? "mini" : "solid"} size="sm" onClick={() => onQuote({ requestId: card.id, title, currency })}>
              {t(quoted ? "quote.new" : "quote.send")}
            </Button>
          )}
          <ActionButton
            variant="mini"
            size="sm"
            action={then(endRequest.bind(null, card.id))}
            done={t(mine ? "request.cancelledToast" : "request.declinedToast")}
            confirm={{ title: t(mine ? "request.cancelTitle" : "request.declineTitle"), body: t(mine ? "request.cancelBody" : "request.declineBody"), submit: t(mine ? "request.cancelConfirm" : "request.declineConfirm"), danger: true }}
          >
            {t(mine ? "request.cancel" : "request.decline")}
          </ActionButton>
        </div>
      )}
      {kind === "quote" && card.status === "sent" && (
        <div className="flex flex-wrap gap-2">
          {mine ? (
            <ActionButton variant="mini" size="sm" action={then(withdrawQuote.bind(null, card.id))} done={t("quote.withdrawnToast")} confirm={{ title: t("quote.withdrawTitle"), body: t("quote.withdrawBody"), submit: t("quote.withdrawConfirm"), danger: true }}>
              {t("quote.withdraw")}
            </ActionButton>
          ) : (
            <>
              {!late && !locked && (
                <ActionButton variant="solid" size="sm" action={then(decideQuote.bind(null, card.id, true))} done={t("quote.acceptedToast")} confirm={{ title: t("quote.acceptTitle"), body: t("quote.acceptBody"), submit: t("quote.acceptConfirm") }}>
                  {t("quote.accept")}
                </ActionButton>
              )}
              <ActionButton variant="mini" size="sm" action={then(decideQuote.bind(null, card.id, false))} done={t("quote.declinedToast")} confirm={{ title: t("quote.declineTitle"), body: t("quote.declineBody"), submit: t("quote.declineConfirm"), danger: true }}>
                {t("quote.decline")}
              </ActionButton>
            </>
          )}
        </div>
      )}
      {kind === "quote" && card.projectId && (
        <Button asChild variant="solid" size="sm" className="self-start">
          <Link href={`/dashboard/projects/${card.projectId}`}>{t("open")}</Link>
        </Button>
      )}
    </div>
  );
}
