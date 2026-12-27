"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Flag, Globe, Link2, LoaderCircle, Mail, MessageCircle, Phone } from "lucide-react";
import {
  MEDIA_BUYER_CHARGE_MODELS,
  MEDIA_BUYER_LINK_KEYS,
  MEDIA_BUYER_PLATFORMS,
  MEDIA_BUYER_REASON_MAX,
  type MediaBuyerCard,
  type MediaBuyerLinkKey,
} from "@workspace/lib/media-buyers";
import { getSocialPlatform } from "@workspace/store-sections/social";
import { SocialIcon } from "@workspace/store-sections/social-icon";
import { Field, Modal, NativeSelect, SellerButton, SellerCard, StatusBadge, Tag, TextArea } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { reportMediaBuyerAction } from "./media-buyers.server";

const YEARS_OPTIONS = [1, 2, 3, 5, 10] as const;
const ABOUT_EXCERPT = 140;

/** The filters: each change rewrites the URL (`charge`, `years`, `platform`) and drops the page. */
export function MediaBuyerFiltersBar({ chargeModel, minYears, platform }: { chargeModel: string; minYears: number; platform: string }) {
  const t = useTranslations("mediaBuyers");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const update = (key: "charge" | "years" | "platform", value: string) => {
    const params = new URLSearchParams();
    const next = { charge: chargeModel, years: minYears ? String(minYears) : "", platform, [key]: value };
    for (const [k, v] of Object.entries(next)) if (v) params.set(k, v);
    const query = params.toString();
    startTransition(() => router.replace(query ? `/media-buyers?${query}` : "/media-buyers"));
  };

  const yearsOptions = YEARS_OPTIONS.includes(minYears as (typeof YEARS_OPTIONS)[number]) || !minYears ? YEARS_OPTIONS : [...YEARS_OPTIONS, minYears].sort((a, b) => a - b);

  return (
    <div className="grid grid-cols-3 gap-3 max-[720px]:grid-cols-1" aria-busy={pending}>
      <Field label={t("filters.charge")}>
        <NativeSelect value={chargeModel} onChange={(e) => update("charge", e.target.value)}>
          <option value="">{t("filters.any")}</option>
          {MEDIA_BUYER_CHARGE_MODELS.map((model) => (
            <option key={model} value={model}>
              {t(`charge.${model}`)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label={t("filters.years")}>
        <NativeSelect value={minYears ? String(minYears) : ""} onChange={(e) => update("years", e.target.value)}>
          <option value="">{t("filters.any")}</option>
          {yearsOptions.map((years) => (
            <option key={years} value={years}>
              {t("filters.yearsOption", { count: years })}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label={t("filters.platform")}>
        <NativeSelect value={platform} onChange={(e) => update("platform", e.target.value)}>
          <option value="">{t("filters.any")}</option>
          {MEDIA_BUYER_PLATFORMS.map((item) => (
            <option key={item} value={item}>
              {t(`platform.${item}`)}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </div>
  );
}

// Every stored link but WhatsApp (it has its own button above); the shared platforms show their brand logo.
const LINK_KEYS = MEDIA_BUYER_LINK_KEYS.filter((key) => key !== "whatsapp");

function LinkIcon({ linkKey }: { linkKey: MediaBuyerLinkKey }) {
  if (getSocialPlatform(linkKey)) return <SocialIcon platform={linkKey} className="size-4" />;
  return linkKey === "website" ? <Globe aria-hidden /> : <Link2 aria-hidden />;
}

function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "");
  return letters.join("").toUpperCase();
}

/** One approved buyer: photo or initials, facts, an expandable about text, contact buttons and Report. */
export function MediaBuyerCardView({ card }: { card: MediaBuyerCard }) {
  const t = useTranslations("mediaBuyers");
  const locale = useLocale() === "en" ? "en" : "ar";
  const linkLabel = (key: MediaBuyerLinkKey) => getSocialPlatform(key)?.label[locale] ?? t(`links.${key}`);
  const [expanded, setExpanded] = useState(false);
  const long = card.about.length > ABOUT_EXCERPT;
  const about = expanded || !long ? card.about : `${card.about.slice(0, ABOUT_EXCERPT).trimEnd()}…`;
  const socialLinks = LINK_KEYS.flatMap((key) => {
    const href = card.links[key];
    return href && href.startsWith("https://") ? [{ key, href }] : [];
  });

  return (
    <SellerCard className="flex w-full flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-(--s-tint) text-base font-bold text-(--s-primary)">
          {card.photoUrl ? <Image src={card.photoUrl} alt="" fill sizes="56px" className="object-cover" unoptimized /> : <span aria-hidden>{initialsOf(card.displayName)}</span>}
        </span>
        <div className="min-w-0">
          <b className="block truncate text-(length:--s-fs-sub) font-bold text-(--s-ink)">{card.displayName}</b>
          <small className="text-[12.5px] text-(--s-subtle)">{t("card.years", { count: card.yearsExperience })}</small>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge tone="info">{t(`charge.${card.chargeModel}`)}</StatusBadge>
        {card.platforms.map((platform) => (
          <Tag key={platform}>{t(`platform.${platform}`)}</Tag>
        ))}
      </div>

      <p className="text-pretty text-[13px] leading-[1.8] text-(--s-text) [overflow-wrap:anywhere]">
        {about}
        {long && (
          <button type="button" onClick={() => setExpanded((v) => !v)} className="ms-1.5 cursor-pointer text-[12.5px] font-bold text-(--s-primary)" aria-expanded={expanded}>
            {expanded ? t("card.less") : t("card.more")}
          </button>
        )}
      </p>

      <div className="mt-auto flex flex-col gap-2.5">
        <div className="flex flex-wrap gap-2">
          {card.whatsappUrl && (
            <SellerButton variant="solid" size="sm" asChild>
              <a href={card.whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden />
                {t("card.whatsapp")}
              </a>
            </SellerButton>
          )}
          <SellerButton variant="mini" size="sm" asChild>
            <a href={`tel:${card.phone}`}>
              <Phone aria-hidden />
              {t("card.call")}
            </a>
          </SellerButton>
          <SellerButton variant="mini" size="sm" asChild>
            <a href={`mailto:${card.email}`}>
              <Mail aria-hidden />
              {t("card.email")}
            </a>
          </SellerButton>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {socialLinks.map(({ key, href }) => {
              return (
                <SellerButton key={key} variant="mini" size="xs" data-phone-icon asChild>
                  <a href={href} target="_blank" rel="noopener noreferrer nofollow" aria-label={linkLabel(key)} title={linkLabel(key)}>
                    <LinkIcon linkKey={key} />
                  </a>
                </SellerButton>
              );
            })}
          </div>
          <ReportButton buyerUserId={card.userId} buyerName={card.displayName} />
        </div>
      </div>
    </SellerCard>
  );
}

/** "Report": a short reason, sent to the Tallaby team. The seller comes from the session on the server. */
function ReportButton({ buyerUserId, buyerName }: { buyerUserId: string; buyerName: string }) {
  const t = useTranslations("mediaBuyers.report");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  const formId = `report-media-buyer-${buyerUserId}`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await reportMediaBuyerAction(buyerUserId, reason);
      if (!result.success) {
        toast.error(t(`messages.${result.messageKey}`));
        return;
      }
      toast.success(t(`messages.${result.messageKey}`));
      setOpen(false);
      setReason("");
    });
  };

  return (
    <>
      <SellerButton variant="mini" size="xs" onClick={() => setOpen(true)}>
        <Flag aria-hidden />
        {t("button")}
      </SellerButton>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t("title", { name: buyerName })}
        description={t("description")}
        footer={
          <>
            <SellerButton variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              {t("cancel")}
            </SellerButton>
            <SellerButton type="submit" form={formId} disabled={pending || reason.trim().length === 0}>
              {pending && <LoaderCircle className="animate-spin" aria-hidden />}
              {t("submit")}
            </SellerButton>
          </>
        }
      >
        <form id={formId} onSubmit={submit} className="flex flex-col gap-1.5">
          <Field label={t("reason")}>
            <TextArea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={MEDIA_BUYER_REASON_MAX} rows={4} required />
          </Field>
          <small className="text-end text-xs text-(--s-faint) tabular-nums">
            {reason.length}/{MEDIA_BUYER_REASON_MAX}
          </small>
        </form>
      </Modal>
    </>
  );
}
