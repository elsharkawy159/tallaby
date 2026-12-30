"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Ban, LoaderCircle, Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { INACTIVE_DAYS_DEFAULT, type EmailCampaignLimits, type EmailTemplateId } from "@workspace/lib/email-campaigns";
import type { CampaignProductOption, EmailAllowance, StoreCampaign, WinbackOverview } from "@workspace/lib/email-campaigns/server";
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
import { Skeleton } from "@workspace/ui/components/skeleton";
import { EmptyState, IconButton, Modal, Note, Row, Rows, SectionCard, SellerButton, SellerCard, StatusBadge, type BadgeTone } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { Link, useRouter } from "@/i18n/navigation";
import { useCan } from "@/lib/auth/can.client";
import { formatDateTime, formatNumber, formatPiastres } from "@/lib/i18n/format";
import { MiniStats } from "../../orders/orders-ui";
import { queueBlocker, withInertLinks } from "./email-campaigns.lib";
import { cancelCampaignAction, createCampaign, deleteCampaign } from "./email-campaigns.server";
import type { CampaignActionResult } from "./email-campaigns.types";
import { EmailQuotaCard } from "./email-quota.client";
import { WinbackCard } from "./winback-card.client";

// The editor (Drag & Drop, pickers) loads when a campaign is opened, the mockups when they are shown.
const EmailEditor = dynamic(() => import("./editor/email-editor.client").then((module) => module.EmailEditor), {
  ssr: false,
  loading: () => <Skeleton className="h-96 rounded-(--s-r-card)" />,
});
const EmailTemplatesDialog = dynamic(() => import("./templates-dialog.client").then((module) => module.EmailTemplatesDialog), { ssr: false });

type Data = {
  campaigns: StoreCampaign[];
  winback: WinbackOverview | null;
  products: CampaignProductOption[];
  /** Coupons that work now in this store. */
  coupons: { id: string; code: string; name: string }[];
  hasSocial: boolean;
  unsubscribed: number;
  queuedToday: number;
};

type Props = {
  /** The sidebar's active store (the page follows it, no picker here); null = the seller has no store. */
  storeId: string | null;
  storeName: string;
  storeLive: boolean;
  limits: EmailCampaignLimits;
  allowance: EmailAllowance;
  /** Automatic win-back emails don't go out (the email policy). */
  winbackPaused: boolean;
  /** False for a staff member (F-09d): buying emails and topping up the wallet are the owner's. Default true. */
  canBuy?: boolean;
  data: Data | null;
};

/** Marketing › Email campaigns: this month's emails, the campaign list, the editor and the win-back card. */
export function EmailCampaignsView({ storeId, storeName, storeLive, limits, allowance, winbackPaused, canBuy = true, data }: Props) {
  const can = useCan();
  const canEdit = can("marketing.edit");
  // A new campaign is written in the same form as an edit.
  const canCreate = canEdit && can("marketing.add");
  const t = useTranslations("emailCampaigns");
  const locale = useLocale();
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "delete" | "cancel"; id: string } | null>(null);
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!storeId || !data) {
    return <EmptyCard title={t("noStore.title")} body={t("noStore.body")} />;
  }

  const report = <T,>(res: CampaignActionResult<T>, ok?: string): res is { success: true; data: T } => {
    if (res.success) {
      if (ok) toast.success(ok);
      return true;
    }
    toast.error(t(`errors.${res.error}`));
    return false;
  };

  // Not activated (F-68): nothing to compose or send. Drafts stay; they can be deleted.
  const locked = allowance.locked;
  const editing = !locked && editingId ? data.campaigns.find((c) => c.id === editingId && c.status === "draft") ?? null : null;
  const sentTotal = data.campaigns.reduce((n, c) => n + c.sentCount, 0);
  const hasHistory = data.campaigns.some((c) => c.status !== "draft") || data.unsubscribed > 0;
  const blocker = queueBlocker({ storeLive, queuedToday: data.queuedToday, campaignsPerDay: limits.campaignsPerDay, allowance });

  const newCampaign = (templateId: EmailTemplateId) =>
    startTransition(async () => {
      const res = await createCampaign({ storeId, templateId });
      setTemplatesOpen(false);
      if (report(res)) {
        setEditingId(res.data.id);
        router.refresh();
      }
    });

  const runConfirm = () =>
    startTransition(async () => {
      if (!confirm) return;
      const res =
        confirm.kind === "delete"
          ? await deleteCampaign({ storeId, campaignId: confirm.id })
          : await cancelCampaignAction({ storeId, campaignId: confirm.id });
      setConfirm(null);
      if (report(res, t(confirm.kind === "delete" ? "toasts.deleted" : "toasts.cancelled"))) router.refresh();
    });

  return (
    <>
      {!storeLive && (
        <Note tone="amber">
          <span role="status">
            {t("offline")}{" "}
            <Link href="/stores" className="-my-2 inline-block py-2 underline underline-offset-2">
              {t("offlineAction")}
            </Link>
          </span>
        </Note>
      )}

      {allowance.locked ? (
        <Note tone="amber">
          {allowance.pendingReview ? t("allowance.pending") : t("allowance.locked", { min: formatPiastres(TOP_UP_MIN_PIASTRES, locale) })}{" "}
          {!allowance.pendingReview && canBuy && (
            <Link href="/wallet" className="-my-2 inline-block py-2 underline underline-offset-2">
              {t("allowance.topUp")}
            </Link>
          )}
        </Note>
      ) : (
        allowance.live && !editing && <EmailQuotaCard allowance={allowance} canBuy={canBuy} />
      )}

      {!editing && hasHistory && (
        <MiniStats
          className="min-[721px]:max-w-2xl"
          items={[
            { label: t("stats.sent"), value: formatNumber(sentTotal, locale) },
            { label: t("stats.unsubscribed"), value: formatNumber(data.unsubscribed, locale) },
            {
              label: t("stats.today"),
              value: t("stats.todayValue", {
                used: formatNumber(Math.min(data.queuedToday, limits.campaignsPerDay), locale),
                max: formatNumber(limits.campaignsPerDay, locale),
              }),
            },
          ]}
        />
      )}

      {editing ? (
        <EmailEditor
          key={editing.id}
          storeId={storeId}
          storeName={storeName}
          campaign={editing}
          choices={{ storeId, products: data.products, coupons: data.coupons, hasSocial: data.hasSocial }}
          limits={limits}
          blocker={blocker}
          onClose={() => setEditingId(null)}
        />
      ) : (
        <SectionCard
          icon={Mail}
          title={t("list.title")}
          description={t("list.limits", { recipients: formatNumber(limits.maxRecipients, locale), perDay: formatNumber(limits.campaignsPerDay, locale) })}
          action={
            canCreate && data.campaigns.length > 0 ? (
              <SellerButton type="button" size="sm" disabled={pending || locked} onClick={() => setTemplatesOpen(true)}>
                {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
                {t("list.new")}
              </SellerButton>
            ) : undefined
          }
        >
          {data.campaigns.length === 0 ? (
            <EmptyState
              icon={Mail}
              image="/illustrations/empty/email-campaigns.png"
              title={t("list.emptyTitle")}
              description={
                <ol className="list-inside list-decimal">
                  <li>{t("list.emptyStep1")}</li>
                  <li>{t("list.emptyStep2")}</li>
                  <li>{t("list.emptyStep3")}</li>
                </ol>
              }
              action={
                canCreate && (
                  <SellerButton type="button" disabled={pending || locked} onClick={() => setTemplatesOpen(true)}>
                    {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
                    {t("list.emptyAction")}
                  </SellerButton>
                )
              }
            />
          ) : (
            <Rows>
              {data.campaigns.map((c) => (
                <Row
                  key={c.id}
                  title={
                    <>
                      <span className="min-w-0 truncate">{c.subject || t("list.untitled")}</span>
                      <StatusBadge tone={STATUS_TONE[c.status] ?? "muted"}>{t(`status.${c.status}`)}</StatusBadge>
                    </>
                  }
                  description={
                    <>
                      {[
                        c.audience === "inactive"
                          ? t("audience.inactiveShort", { days: formatNumber(c.inactiveDays ?? INACTIVE_DAYS_DEFAULT, locale) })
                          : t(`audience.${c.audience}.label`),
                        c.status === "scheduled" && c.scheduledAt
                          ? t("list.scheduledFor", { date: formatDateTime(c.scheduledAt, locale) })
                          : c.completedAt
                            ? t("list.sentOn", { date: formatDateTime(c.completedAt, locale) })
                            : t("list.createdOn", { date: formatDateTime(c.createdAt, locale) }),
                      ].join(" · ")}
                      {c.status !== "draft" && (
                        <span className="block tabular-nums">
                          {[
                            t("list.countsSent", { sent: formatNumber(c.sentCount, locale), total: formatNumber(c.recipientCount, locale) }),
                            c.failedCount > 0 && t("list.countsFailed", { count: formatNumber(c.failedCount, locale) }),
                            c.skippedCount > 0 && t("list.countsSkipped", { count: formatNumber(c.skippedCount, locale) }),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </>
                  }
                  end={
                    <>
                      {c.status === "draft" && (
                        <>
                          {canEdit && (
                            <IconButton aria-label={t("actions.edit")} disabled={locked} onClick={() => setEditingId(c.id)}>
                              <Pencil aria-hidden />
                            </IconButton>
                          )}
                          {can("marketing.delete") && (
                            <IconButton aria-label={t("actions.delete")} onClick={() => setConfirm({ kind: "delete", id: c.id })}>
                              <Trash2 aria-hidden />
                            </IconButton>
                          )}
                        </>
                      )}
                      {canEdit && (c.status === "scheduled" || c.status === "sending") && (
                        <SellerButton type="button" size="xs" variant="mini" onClick={() => setConfirm({ kind: "cancel", id: c.id })}>
                          <Ban aria-hidden />
                          {t("actions.cancel")}
                        </SellerButton>
                      )}
                    </>
                  }
                />
              ))}
            </Rows>
          )}
        </SectionCard>
      )}

      {canEdit && !editing && data.winback && (
        <WinbackCard storeId={storeId} winback={data.winback} limits={limits} paused={winbackPaused} locked={locked} onPreview={setPreview} />
      )}

      {templatesOpen && <EmailTemplatesDialog open onOpenChange={setTemplatesOpen} pending={pending} onPick={newCampaign} />}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t(confirm?.kind === "cancel" ? "cancelDialog.title" : "deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t(confirm?.kind === "cancel" ? "cancelDialog.body" : "deleteDialog.body")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("dialog.back")}</AlertDialogCancel>
            <AlertDialogAction onClick={runConfirm}>{t(confirm?.kind === "cancel" ? "cancelDialog.confirm" : "deleteDialog.confirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Modal open={preview !== null} onOpenChange={(open) => !open && setPreview(null)} title={preview?.subject ?? ""} width={672}>
        {preview && (
          // Rendered by the backend from escaped React text; sandboxed with no scripts.
          <iframe title={t("preview.title")} sandbox="" srcDoc={withInertLinks(preview.html)} className="h-[70vh] w-full rounded-2xl border border-(--s-line) bg-white" />
        )}
      </Modal>
    </>
  );
}

const STATUS_TONE: Partial<Record<StoreCampaign["status"], BadgeTone>> = {
  sent: "success",
  sending: "info",
  scheduled: "info",
};

function EmptyCard({ title, body }: { title: string; body: string }) {
  return (
    <SellerCard>
      <EmptyState icon={Mail} title={title} description={body} />
    </SellerCard>
  );
}
