"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowUpRight, Check, Eye, FileSpreadsheet, Languages, Loader2, ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { SOCIAL_PLATFORMS } from "@workspace/store-sections/social";
import { AiPhotoCard, type AiPhotoCardProps } from "@workspace/store-editor/ai-chat";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { SellerButton } from "@/components/seller-ui";
import { storeProductsHref } from "@/lib/products/product-routes.lib";
import type { EditWithAiCard, EditWithAiError } from "./server/edit-with-ai.dto";
import { cleanLinks, sentAttachmentsOf, type EditWithAiView, type ProposalView } from "./edit-with-ai-chat.lib";

/**
 * The page's own parts of the "Edit with AI" conversation, shown by
 * `<AiChat>` (which draws the bubbles, the streamed text, Stop and Undo):
 * what a reply changed, its confirm cards, the products-file card, links and
 * the page's error texts.
 */

/** Every error code of the server, plus nothing else: unknown ones are the generic text. */
const ERROR_KEYS = new Set<string>([
  "notFound",
  "readOnly",
  "aiUnavailable",
  "rateLimited",
  "invalidInput",
  "attachmentInvalid",
  "aiDailyLimit",
  "aiNoCredits",
  "aiFailed",
  "draftChanged",
  "actionExpired",
  "actionRunning",
  "actionFailed",
  "uploadUnavailable",
  "generic",
]);
export const chatErrorKey = (error: string) => (ERROR_KEYS.has(error) ? error : "generic");

export const CREDITS_HREF = "/settings/plan";

export function ErrorText({ error }: { error: EditWithAiError }) {
  const t = useTranslations("editWithAi.errors");
  return (
    <>
      {t(chatErrorKey(error))}
      {error === "aiNoCredits" && (
        <>
          {" "}
          <Link href={CREDITS_HREF} className="font-semibold text-(--s-link) underline-offset-2 hover:underline">
            {t("getCredits")}
          </Link>
        </>
      )}
    </>
  );
}

/**
 * Under a finished reply (`<AiChat>`'s `renderExtra`): what it changed on the
 * canvas (a checklist), confirm cards for store changes, the products-file card, links to the dashboard page that
 * does what the chat couldn't, and skipped changes. `<AiChat>` shows the text,
 * "Done", the credits used and Undo.
 */
export function ReplyExtra({
  view,
  storeId,
  onConfirm,
  onCancel,
  onTranslate,
  onPlacePhoto,
  onSeeChange,
}: {
  view: EditWithAiView;
  storeId: string;
  onConfirm: (actionId: string) => void;
  onCancel: (actionId: string) => void;
  /** Runs the site translation a `translate_site` card offers; without it the card isn't shown. */
  onTranslate?: () => Promise<TranslateOutcome>;
  /** Puts a photo of a `pick_photos` card on the site; without it the card isn't shown. */
  onPlacePhoto?: (card: AiPhotoCardProps["card"], ...args: Parameters<AiPhotoCardProps["onPlace"]>) => ReturnType<AiPhotoCardProps["onPlace"]>;
  /** Below `lg`, where the chat covers the preview: opens it at what this reply changed. */
  onSeeChange?: () => void;
}) {
  const t = useTranslations("editWithAi.chat");
  const tLinks = useTranslations("editWithAi.links");
  const changes = view.siteChanges;
  const links = cleanLinks(view.links);
  return (
    <div className="flex flex-col gap-3">
      {changes && changes.lines.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-(--s-line) bg-(--s-surface) px-3.5 py-3">
          <span className="text-[12.5px] font-bold text-(--s-ink)">{t("changesTitle")}</span>
          <ul className="flex flex-col gap-1">
            {changes.lines.map((line, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px] text-(--s-muted)">
                <Check className="mt-1 size-3.5 shrink-0 text-(--s-primary)" aria-hidden />
                <span className="min-w-0 break-words">{line}</span>
              </li>
            ))}
          </ul>
          {onSeeChange && changes.pageId && (
            <button
              type="button"
              onClick={onSeeChange}
              className="mt-0.5 inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-(--s-solid) px-4 text-[13px] font-bold text-(--s-solid-fg) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--s-primary)"
            >
              <Eye className="size-4" aria-hidden />
              {t("seeChange")}
            </button>
          )}
        </div>
      )}
      {changes?.stale && <span className="text-[12.5px] text-(--s-subtle)">{t("stale")}</span>}
      {view.proposals.map((proposal) => (
        <ConfirmCard key={proposal.actionId} proposal={proposal} storeId={storeId} onConfirm={() => onConfirm(proposal.actionId)} onCancel={() => onCancel(proposal.actionId)} />
      ))}
      {view.cards.map((card, i) =>
        card.kind === "translate_site" ? (
          onTranslate ? <TranslateCard key={`translate-${i}`} card={card} onTranslate={onTranslate} /> : null
        ) : card.kind === "pick_photos" ? (
          onPlacePhoto ? <AiPhotoCard key={`photos-${i}`} card={card.photos} onPlace={(slot, choice) => onPlacePhoto(card.photos, slot, choice)} /> : null
        ) : card.kind === "open_builder" ? (
          <BuilderCard key={`builder-${i}`} card={card} />
        ) : (
          <ImportCard key={card.fileRef} card={card} />
        ),
      )}
      {links.length > 0 && (
        <ul aria-label={tLinks("label")} className="flex flex-wrap gap-2">
          {links.map((link) => (
            <li key={link.key}>
              {/* A new tab, so the editor and this chat stay open. */}
              <Link
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-(--s-line) bg-(--s-surface) px-3.5 text-[13px] font-semibold text-(--s-link) transition-colors hover:border-(--s-primary)"
              >
                {tLinks(link.key)}
                <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {view.rejected > 0 && <span className="text-[12.5px] text-(--s-subtle)">{t("skipped", { count: view.rejected })}</span>}
    </div>
  );
}

/**
 * In the seller's own message (`<AiChat>`'s `renderUserExtra`): the photos
 * and files sent with it, also when the turn failed.
 */
export function SentAttachments({ extra }: { extra: unknown }) {
  const t = useTranslations("editWithAi.composer");
  const attachments = sentAttachmentsOf(extra);
  if (attachments.length === 0) return null;
  return (
    <ul aria-label={t("attachments")} className="flex flex-wrap gap-1.5">
      {attachments.map((a, i) => (
        <li key={i}>
          {a.kind === "image" && a.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- the store's own media URL, any host
            <img src={a.url} alt={a.name} className="size-14 rounded-lg object-cover ring-1 ring-(--s-line)" />
          ) : (
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-(--s-surface) px-2 py-1 text-[12px] text-(--s-muted) ring-1 ring-(--s-line)">
              <FileSpreadsheet className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate" dir="auto">
                {a.name}
              </span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Params of an `agent.card.*` line, with a social platform's key shown by its name. */
function cardParams(params: Record<string, string | number | undefined> | undefined, locale: "ar" | "en"): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined) continue;
    if (key === "platform") {
      const platform = SOCIAL_PLATFORMS.find((p) => p.key === value);
      out[key] = platform ? platform.label[locale] : value;
    } else out[key] = value;
  }
  return out;
}

export function ConfirmCard({ proposal, storeId, onConfirm, onCancel }: { proposal: ProposalView; storeId: string; onConfirm: () => void; onCancel: () => void }) {
  const t = useTranslations("editWithAi.card");
  const tRoot = useTranslations();
  const locale = useLocale() === "en" ? "en" : "ar";
  const text = (key: string, params?: Record<string, string | number | undefined>) =>
    tRoot.has(key as never) ? tRoot(key as never, cardParams(params, locale) as never) : "";
  const high = proposal.card.risk === "high";
  const busy = proposal.status === "confirming" || proposal.status === "cancelling";
  const title = text(proposal.card.title, proposal.card.params) || t("fallbackTitle");

  return (
    <div
      role="group"
      aria-label={title}
      className={cn(
        "flex flex-col gap-2.5 rounded-2xl border bg-(--s-surface) px-3.5 py-3 shadow-[0_1px_3px_rgb(13_55_67/0.06)]",
        high ? "border-destructive/50" : "border-(--s-line)",
        (proposal.status === "cancelled" || proposal.status === "failed") && "opacity-70",
      )}
    >
      <span className="text-[13.5px] font-bold text-(--s-ink)">{title}</span>
      {high && (
        <span className="flex items-start gap-1.5 text-[12.5px] font-semibold text-destructive">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t("highRisk")}
        </span>
      )}
      {proposal.card.lines.length > 0 && (
        <ul className="flex flex-col gap-1">
          {proposal.card.lines.map((line, i) => {
            const body = text(line.key, line.params);
            // A before/after photo the code put on the card (brand skill); https only.
            const image = line.image && /^https:\/\//i.test(line.image) ? line.image : null;
            return body ? (
              <li key={i} className="text-[13px] leading-[1.75] break-words text-(--s-muted)">
                {body}
                {image && (
                  // eslint-disable-next-line @next/next/no-img-element -- the store's own media or logo URL, any host
                  <img src={image} alt="" className="mt-1 block max-h-24 max-w-full rounded-lg bg-(--s-hover) object-contain ring-1 ring-(--s-line)" />
                )}
              </li>
            ) : null;
          })}
        </ul>
      )}

      {proposal.status === "done" ? (
        <span className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-success">
          <Check className="size-4" aria-hidden />
          {proposal.product ? (proposal.product.live ? t("productLive") : t("productDraft")) : t("done")}
          {proposal.product && (
            <Link href={storeProductsHref(storeId, `/${encodeURIComponent(proposal.product.id)}`)} className="font-semibold text-(--s-link) underline-offset-2 hover:underline">
              {t("openProduct")}
            </Link>
          )}
          {proposal.creditsUsed ? <span className="text-[11.5px] font-normal text-(--s-subtle)">{t("credits", { count: proposal.creditsUsed })}</span> : null}
        </span>
      ) : proposal.status === "cancelled" ? (
        <span className="text-[12.5px] text-(--s-subtle)">{t("cancelled")}</span>
      ) : proposal.status === "failed" ? (
        <span role="alert" className="text-[12.5px] text-destructive">
          <ErrorText error={proposal.error ?? "generic"} />
        </span>
      ) : (
        <>
          {proposal.error && (
            <span role="alert" className="text-[12.5px] text-destructive">
              <ErrorText error={proposal.error} />
            </span>
          )}
          <span className="flex flex-wrap items-center gap-2">
            <SellerButton type="button" size="sm" variant={high ? "solid" : "amber"} disabled={busy} onClick={onConfirm}>
              {proposal.status === "confirming" && <Loader2 className="animate-spin" aria-hidden />}
              {proposal.status === "confirming" ? t("confirming") : t("confirm")}
            </SellerButton>
            <SellerButton type="button" size="sm" variant="mini" disabled={busy} onClick={onCancel}>
              {t("cancel")}
            </SellerButton>
            {proposal.credits > 0 && <span className="text-[11.5px] text-(--s-subtle)">{t("costs", { count: proposal.credits })}</span>}
          </span>
        </>
      )}
    </div>
  );
}

/** A products file: the from-file import opens in this tab with it; the chat is kept for the way back. */
export function ImportCard({ card }: { card: Extract<EditWithAiCard, { kind: "import_products" }> }) {
  const t = useTranslations("editWithAi.importCard");
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-(--s-line) bg-(--s-surface) px-3.5 py-3">
      <Image src="/illustrations/features/add-file.png" alt="" aria-hidden width={44} height={44} className="size-11 shrink-0 select-none" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-[13.5px] font-bold text-(--s-ink)">{t("title")}</span>
        <span className="truncate text-[12.5px] text-(--s-muted)" dir="auto">
          {card.fileName}
        </span>
        <span className="text-[12px] text-(--s-subtle)">{t("kept")}</span>
        <span>
          <SellerButton asChild size="sm" variant="solid">
            <Link href={card.href}>{t("open")}</Link>
          </SellerButton>
        </span>
      </div>
    </div>
  );
}

/** What the translate card's button got back (the editor's `translateSiteWithAi`). */
export type TranslateOutcome = { ok: true; translated: number; left: number; reloading: boolean } | { ok: false; error: EditWithAiError };

/**
 * Translate the whole site (code card, F-142n): the price is the batches the
 * run plans (it can only be fewer); the button runs the editor's AI
 * translation, which writes the drafts' missing language only.
 */
export function TranslateCard({ card, onTranslate }: { card: Extract<EditWithAiCard, { kind: "translate_site" }>; onTranslate: () => Promise<TranslateOutcome> }) {
  const t = useTranslations("editWithAi.translateCard");
  const [state, setState] = useState<{ status: "idle" | "running" } | { status: "done"; outcome: Extract<TranslateOutcome, { ok: true }> } | { status: "failed"; error: EditWithAiError }>({ status: "idle" });
  const run = async () => {
    setState({ status: "running" });
    const outcome = await onTranslate().catch((): TranslateOutcome => ({ ok: false, error: "generic" }));
    setState(outcome.ok ? { status: "done", outcome } : { status: "failed", error: outcome.error });
  };
  return (
    <div role="group" aria-label={t("title")} className="flex items-start gap-3 rounded-2xl border border-(--s-line) bg-(--s-surface) px-3.5 py-3">
      <Languages className="mt-0.5 size-5 shrink-0 text-(--s-primary)" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-[13.5px] font-bold text-(--s-ink)">{t("title")}</span>
        <span className="text-[12.5px] leading-[1.75] text-(--s-muted)">{t("body")}</span>
        {state.status === "done" ? (
          <span className="flex flex-col gap-1 text-[13px] font-semibold text-success">
            <span className="flex items-center gap-2">
              <Check className="size-4" aria-hidden />
              {t("done", { count: state.outcome.translated })}
            </span>
            {state.outcome.left > 0 && <span className="text-[12.5px] font-normal text-(--s-subtle)">{t("left", { count: state.outcome.left })}</span>}
            {state.outcome.reloading && <span className="text-[12.5px] font-normal text-(--s-subtle)">{t("reloading")}</span>}
          </span>
        ) : (
          <>
            {state.status === "failed" && (
              <span role="alert" className="text-[12.5px] text-destructive">
                <ErrorText error={state.error} />
              </span>
            )}
            <span className="flex flex-wrap items-center gap-2">
              <SellerButton type="button" size="sm" variant="amber" disabled={state.status === "running"} onClick={() => void run()}>
                {state.status === "running" && <Loader2 className="animate-spin" aria-hidden />}
                {state.status === "running" ? t("translating") : t("translate")}
              </SellerButton>
              {card.credits > 0 && <span className="text-[11.5px] text-(--s-subtle)">{t("costs", { count: card.credits })}</span>}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/** A new store: the AI Store Builder opens in a new tab, so the editor and this chat stay open. */
export function BuilderCard({ card }: { card: Extract<EditWithAiCard, { kind: "open_builder" }> }) {
  const t = useTranslations("editWithAi.builderCard");
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-(--s-line) bg-(--s-surface) px-3.5 py-3">
      <Image src="/illustrations/features/add-ai.png" alt="" aria-hidden width={44} height={44} className="size-11 shrink-0 select-none" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-[13.5px] font-bold text-(--s-ink)">{t("title")}</span>
        <span className="text-[12.5px] leading-[1.75] text-(--s-muted)">{t("body")}</span>
        <span>
          <SellerButton asChild size="sm" variant="solid">
            <Link href={card.href} target="_blank" rel="noopener noreferrer">
              {t("open")}
              <ArrowUpRight className="rtl:-scale-x-100" aria-hidden />
            </Link>
          </SellerButton>
        </span>
      </div>
    </div>
  );
}
