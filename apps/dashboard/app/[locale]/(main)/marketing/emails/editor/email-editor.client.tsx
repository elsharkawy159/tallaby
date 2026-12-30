"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Eye, LoaderCircle, Mail, Pencil, Send, SendHorizonal } from "lucide-react";
import { toast } from "sonner";
import { CAMPAIGN_SUBJECT_MAX, emailTemplate, hasLink, INACTIVE_DAYS_DEFAULT, type EmailBlockType, type EmailCampaignLimits, type EmailDesign, type EmailTemplateId } from "@workspace/lib/email-campaigns";
import type { StoreCampaign } from "@workspace/lib/email-campaigns/server";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Field, SectionCard, Segmented, SellerButton, TextAction, TextInput } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { formatDateTime, formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { EmailCampaignPreview, useWideLayout } from "../email-campaign-preview.client";
import { sendBlocker, type QueueBlocker } from "../email-campaigns.lib";
import { saveCampaign, sendCampaign, sendCampaignTest } from "../email-campaigns.server";
import type { CampaignActionResult } from "../email-campaigns.types";
import { EmailTemplatesDialog } from "../templates-dialog.client";
import type { EditorChoices } from "./block-fields.client";
import { EmailAudienceCard, useAudienceCount, useSendTime, type AudienceChoice } from "./email-audience.client";
import { EmailBlocksCard } from "./email-blocks.client";
import { addBlock, campaignDesign, newBlock } from "./email-editor.lib";
import { EmailLookCard } from "./email-look.client";

/** The "New arrivals" template starts with the newest products, like a new campaign does. */
const NEWEST = 4;

type Draft = AudienceChoice & { subject: string; design: EmailDesign };

const toDraft = (campaign: StoreCampaign): Draft => ({
  subject: campaign.subject,
  design: campaignDesign(campaign),
  audience: campaign.audience,
  inactiveDays: campaign.inactiveDays ?? INACTIVE_DAYS_DEFAULT,
});

const toContent = ({ inactiveDays, ...draft }: Draft) => ({ ...draft, inactiveDays: draft.audience === "inactive" ? inactiveDays : null });

/** One campaign draft: its parts, look, audience and time, beside the email as customers get it (ROADMAP.md F-198). */
export function EmailEditor({
  storeId,
  storeName,
  campaign,
  choices,
  limits,
  blocker,
  onClose,
}: {
  storeId: string;
  storeName: string;
  campaign: StoreCampaign;
  choices: EditorChoices;
  limits: EmailCampaignLimits;
  blocker: QueueBlocker | null;
  onClose: () => void;
}) {
  const t = useTranslations("emailCampaigns");
  const locale = useLocale();
  const router = useRouter();
  const wide = useWideLayout();
  const [pane, setPane] = useState<"edit" | "preview">("edit");
  const [draft, setDraft] = useState<Draft>(() => toDraft(campaign));
  const [savedKey, setSavedKey] = useState(() => JSON.stringify(toContent(toDraft(campaign))));
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | "send" | "leave" | "templates">(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<null | "save" | "test" | "send">(null);
  const count = useAudienceCount(storeId, draft);
  const when = useSendTime();

  const content = toContent(draft);
  const currentKey = JSON.stringify(content);
  const setDesign = (design: EmailDesign) => setDraft((current) => ({ ...current, design }));

  const add = (type: EmailBlockType) => {
    const id = crypto.randomUUID();
    setDesign(addBlock(draft.design, newBlock(type, id, campaign.locale), openId));
    setOpenId(id);
  };

  const pickTemplate = (id: EmailTemplateId) => {
    const newest = id === "newArrivals" ? choices.products.slice(0, NEWEST).map((product) => product.id) : [];
    const template = emailTemplate(id, campaign.locale, newest);
    setDraft((current) => ({ ...current, subject: current.subject || template.subject, design: { ...template.design, style: current.design.style, footer: current.design.footer } }));
    setOpenId(null);
    setDialog(null);
  };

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

  const save = (after?: () => void) =>
    act("save", async () => {
      const res = await saveCampaign({ storeId, campaignId: campaign.id, content });
      if (fail(res)) return;
      setSavedKey(currentKey);
      toast.success(t("toasts.saved"));
      after?.();
      router.refresh();
    });

  const test = () =>
    act("test", async () => {
      const res = await sendCampaignTest({ storeId, campaignId: campaign.id, content });
      if (!fail(res)) toast.success(t("toasts.testSent"));
    });

  const send = () =>
    act("send", async () => {
      setDialog(null);
      const res = await sendCampaign({ storeId, campaignId: campaign.id, content, scheduledAt: when.iso });
      if (fail(res) || !res.success) return;
      toast.success(t(res.data.scheduled ? "toasts.scheduled" : "toasts.sending", { count: res.data.recipients }));
      onClose();
      router.refresh();
    });

  const leave = () => (currentKey === savedKey ? onClose() : setDialog("leave"));

  const scheduling = when.mode === "schedule";
  const testsLeft = Math.max(0, limits.testSendsPerCampaign - campaign.testSendCount);
  const stop = sendBlocker({ queue: blocker, content, schedule: scheduling ? when.schedule : null, recipients: count.audience?.recipients ?? null });
  const audienceName =
    draft.audience === "inactive" ? t("audience.inactiveShort", { days: formatNumber(draft.inactiveDays, locale) }) : t(`audience.${draft.audience}.label`);
  const badSubject = hasLink(draft.subject);
  const closeDialog = (open: boolean) => !open && setDialog(null);

  return (
    <div className="flex flex-col gap-4">
      <TextAction type="button" onClick={leave} className="min-h-(--s-h-md) self-start">
        <ArrowLeft className="rtl:rotate-180" aria-hidden />
        {t("composer.back")}
      </TextAction>

      <Segmented
        className="self-start xl:hidden max-[600px]:w-full"
        value={pane}
        onChange={setPane}
        options={[
          { value: "edit", label: <PaneLabel icon={<Pencil />} text={t("composer.editTab")} /> },
          { value: "preview", label: <PaneLabel icon={<Eye />} text={t("composer.previewTab")} /> },
        ]}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] xl:items-start">
        <div className={cn("flex min-w-0 flex-col gap-4", pane !== "edit" && "hidden xl:flex")}>
          <SectionCard icon={Mail} title={t("composer.subject")} description={t("composer.subjectDescription")}>
            <Field error={badSubject ? t("errors.subjectLink") : undefined}>
              <TextInput
                id="campaign-subject"
                aria-label={t("composer.subject")}
                value={draft.subject}
                maxLength={CAMPAIGN_SUBJECT_MAX}
                onChange={(e) => setDraft((current) => ({ ...current, subject: e.target.value }))}
                placeholder={t("composer.subjectPlaceholder")}
                aria-invalid={badSubject}
              />
            </Field>
          </SectionCard>

          <EmailBlocksCard
            design={draft.design}
            choices={choices}
            openId={openId}
            disabled={pending}
            onOpen={setOpenId}
            onChange={setDesign}
            onAdd={add}
            onTemplates={() => setDialog("templates")}
          />
          <EmailLookCard storeId={storeId} design={draft.design} disabled={pending} onChange={setDesign} />

          <EmailAudienceCard value={draft} count={count} when={when} onChange={({ audience, inactiveDays }) => setDraft((current) => ({ ...current, audience, inactiveDays }))}>
            <div className="flex flex-col gap-2 border-t border-(--s-line-soft) pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <SellerButton type="button" variant="outline" disabled={pending} onClick={() => save()}>
                  {busy === "save" && <LoaderCircle className="animate-spin" aria-hidden />}
                  {t("actions.saveDraft")}
                </SellerButton>
                <SellerButton type="button" variant="outline" disabled={pending || testsLeft === 0} onClick={test}>
                  {busy === "test" ? <LoaderCircle className="animate-spin" aria-hidden /> : <Mail aria-hidden />}
                  {t("actions.test", { count: testsLeft })}
                </SellerButton>
                <SellerButton type="button" className="ms-auto max-[600px]:ms-0 max-[600px]:w-full" disabled={pending || stop !== null} onClick={() => setDialog("send")}>
                  {busy === "send" ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />}
                  {t(scheduling ? "actions.schedule" : "actions.sendNow")}
                </SellerButton>
              </div>
              {stop && stop !== "recipientsUnknown" && (
                <p className="text-xs text-(--s-faint)" role="status">
                  {t(`errors.${stop}`)}
                </p>
              )}
            </div>
          </EmailAudienceCard>
        </div>

        <div className={cn("min-w-0 xl:sticky xl:top-4", pane !== "preview" && "hidden xl:block")}>
          <EmailCampaignPreview storeId={storeId} storeName={storeName} subject={draft.subject} content={content} enabled={wide || pane === "preview"} />
        </div>
      </div>

      <EmailTemplatesDialog open={dialog === "templates"} onOpenChange={closeDialog} replacing pending={pending} onPick={pickTemplate} />

      <AlertDialog open={dialog === "send"} onOpenChange={closeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t(scheduling ? "sendDialog.scheduleTitle" : "sendDialog.title", { count: count.audience?.recipients ?? 0 })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("sendDialog.audience", { audience: audienceName })}{" "}
              {when.iso ? t("sendDialog.scheduleBody", { date: formatDateTime(when.iso, locale) }) : t("sendDialog.body")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("dialog.back")}</AlertDialogCancel>
            <AlertDialogAction onClick={send}>
              <SendHorizonal aria-hidden />
              {t(scheduling ? "actions.schedule" : "actions.sendNow")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialog === "leave"} onOpenChange={closeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("leaveDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("leaveDialog.body")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("leaveDialog.stay")}</AlertDialogCancel>
            <SellerButton type="button" variant="outline" onClick={onClose}>
              {t("leaveDialog.discard")}
            </SellerButton>
            <AlertDialogAction onClick={() => save(onClose)}>{t("leaveDialog.save")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PaneLabel({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 [&_svg]:size-3.5">
      {icon}
      {text}
    </span>
  );
}
