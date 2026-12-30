"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Eye, LoaderCircle, Mail, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { CAMPAIGN_BODY_MAX, CAMPAIGN_SUBJECT_MAX, WINBACK_DAYS_MAX, WINBACK_DAYS_MIN, type EmailCampaignLimits } from "@workspace/lib/email-campaigns";
import type { WinbackOverview } from "@workspace/lib/email-campaigns/server";
import { Field, SectionCard, SellerButton, StatusBadge, TextArea, TextInput, Toggle } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { formatNumber } from "@/lib/i18n/format";
import { DaysInput } from "./days-input.client";
import { previewCampaignEmail, saveWinback, sendWinbackTest } from "./email-campaigns.server";
import type { CampaignActionResult } from "./email-campaigns.types";

/** The automatic email to customers who stopped ordering (F-16e). */
export function WinbackCard({
  storeId,
  winback,
  limits,
  paused,
  locked,
  onPreview,
}: {
  storeId: string;
  winback: WinbackOverview;
  limits: EmailCampaignLimits;
  paused: boolean;
  locked: boolean;
  onPreview: (value: { subject: string; html: string }) => void;
}) {
  const t = useTranslations("emailCampaigns");
  const locale = useLocale();
  const router = useRouter();
  const [value, setValue] = useState({ enabled: winback.enabled, days: winback.days, subject: winback.subject, body: winback.body });
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<null | "save" | "test" | "preview">(null);

  const act = (kind: NonNullable<typeof busy>, fn: () => Promise<void>) =>
    startTransition(async () => {
      setBusy(kind);
      try {
        await fn();
      } finally {
        setBusy(null);
      }
    });

  const fail = (res: CampaignActionResult<unknown>) => {
    if (!res.success) toast.error(t(`errors.${res.error}`));
    return !res.success;
  };

  const content = { subject: value.subject, body: value.body, ctaLabel: null, productIds: [], audience: "buyers" };

  // Paused by the email policy: nothing goes out, so the switch and form would promise what doesn't happen. The saved settings stay.
  if (paused) {
    return (
      <SectionCard
        icon={Undo2}
        title={t("winback.title")}
        description={t("winback.pausedBody")}
        action={<StatusBadge tone="muted">{t("winback.paused")}</StatusBadge>}
      />
    );
  }

  return (
    <SectionCard
      icon={Undo2}
      title={t("winback.title")}
      description={t("winback.description", { perDay: formatNumber(limits.winbackPerStorePerDay, locale) })}
      action={
        <Toggle
          id="winback-enabled"
          label={value.enabled ? t("winback.on") : t("winback.off")}
          checked={value.enabled}
          disabled={locked && !value.enabled}
          onCheckedChange={(on) => setValue((v) => ({ ...v, enabled: on }))}
        />
      }
    >
      {(value.enabled || winback.enabled) && (
        <>
          <p className="text-xs text-(--s-subtle)">
            {t("winback.stats", {
              sent: formatNumber(winback.sentLast30Days, locale),
              pending: formatNumber(winback.pending, locale),
            })}
          </p>
          <Field label={t("winback.days")} htmlFor="winback-days">
            <DaysInput
              id="winback-days"
              value={value.days}
              onCommit={(days) => setValue((v) => ({ ...v, days }))}
              range={{ min: WINBACK_DAYS_MIN, max: WINBACK_DAYS_MAX, fallback: WINBACK_DAYS_MIN }}
            />
          </Field>
          <Field label={t("winback.subject")} htmlFor="winback-subject">
            <TextInput
              id="winback-subject"
              value={value.subject}
              maxLength={CAMPAIGN_SUBJECT_MAX}
              onChange={(e) => setValue((v) => ({ ...v, subject: e.target.value }))}
              placeholder={t("winback.subjectPlaceholder")}
            />
          </Field>
          <Field label={t("winback.body")} htmlFor="winback-body" note={t("winback.hint")}>
            <TextArea
              id="winback-body"
              value={value.body}
              maxLength={CAMPAIGN_BODY_MAX}
              rows={5}
              onChange={(e) => setValue((v) => ({ ...v, body: e.target.value }))}
              placeholder={t("winback.bodyPlaceholder")}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <SellerButton
              type="button"
              variant="solid"
              disabled={pending || (locked && value.enabled)}
              onClick={() =>
                act("save", async () => {
                  const res = await saveWinback({ storeId, settings: value });
                  if (fail(res)) return;
                  toast.success(t("toasts.winbackSaved"));
                  router.refresh();
                })
              }
            >
              {busy === "save" && <LoaderCircle className="animate-spin" aria-hidden />}
              {t("actions.save")}
            </SellerButton>
            <SellerButton
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() =>
                act("preview", async () => {
                  const res = await previewCampaignEmail({ storeId, kind: "winback", content });
                  if (!fail(res) && res.success) onPreview(res.data);
                })
              }
            >
              {busy === "preview" ? <LoaderCircle className="animate-spin" aria-hidden /> : <Eye aria-hidden />}
              {t("actions.preview")}
            </SellerButton>
            <SellerButton
              type="button"
              variant="outline"
              disabled={pending || locked}
              onClick={() =>
                act("test", async () => {
                  const res = await sendWinbackTest({ storeId, settings: value });
                  if (!fail(res)) toast.success(t("toasts.testSent"));
                })
              }
            >
              {busy === "test" ? <LoaderCircle className="animate-spin" aria-hidden /> : <Mail aria-hidden />}
              {t("actions.testWinback")}
            </SellerButton>
          </div>
        </>
      )}
    </SectionCard>
  );
}
