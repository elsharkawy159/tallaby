"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Bot, ChevronDown, PlugZap } from "lucide-react";
import type { AgentActivityRow, AgentGrantSummary } from "@workspace/lib/agents/server";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { EmptyState, IconTile, SectionCard, SellerButton, StatusBadge, Tag } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { formatDate } from "@/lib/i18n/format";
import { LearnMoreLink } from "../learn-more-link";
import { LoadError } from "../load-error.client";
import { TimeAgo } from "../time-ago.client";
import { useReturnFocus } from "../use-return-focus.client";
import { ACTIVITY_TONES, activityReasonKey, toolLabelKey } from "./connections.lib";
import { disconnectAssistant } from "./connections.server";

/**
 * The assistants connected to the seller's account, and their last actions
 * (ROADMAP.md F-29d). `null` = the list couldn't be read. An assistant's name
 * is text it chose itself: plain text only, and never with a brand's logo,
 * which would vouch for a name nobody checked.
 */
export function ConnectedAssistants({
  grants,
  activity,
  docsHref,
}: {
  grants: AgentGrantSummary[] | null;
  activity: AgentActivityRow[] | null;
  docsHref: string;
}) {
  const t = useTranslations("agentConnections");
  const router = useRouter();
  const focus = useReturnFocus();
  const [leaving, setLeaving] = useState<AgentGrantSummary | null>(null);
  const [isPending, startTransition] = useTransition();

  const disconnect = () => {
    if (!leaving) return;
    startTransition(async () => {
      const result = await disconnectAssistant(leaving.id);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setLeaving(null);
      toast.success(t("disconnected"));
      router.refresh();
    });
  };

  return (
    <SectionCard data-clarity-mask="true" icon={PlugZap} title={t("title")} description={t("description")}>
      {grants === null ? (
        <LoadError message={t("loadError")} />
      ) : grants.length === 0 ? (
        <EmptyState icon={Bot} title={t("empty.title")} description={t("empty.body")} className="py-2" />
      ) : (
        <ul className="flex flex-col divide-y divide-(--s-line-soft) overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface)">
          {grants.map((grant) => (
            <Assistant key={grant.id} grant={grant} onDisconnect={() => {
                focus.remember();
                setLeaving(grant);
              }} />
          ))}
        </ul>
      )}

      {activity === null ? <LoadError message={t("activity.loadError")} /> : activity.length > 0 && <Activity rows={activity} />}
      <LearnMoreLink href={docsHref} />

      <ConfirmActionDialog
        open={leaving !== null}
        onOpenChange={(open) => {
          if (open) return;
          setLeaving(null);
          focus.restore();
        }}
        title={t("confirm.title")}
        description={<span className="break-words">{t("confirm.body", { name: leaving?.name ?? "" })}</span>}
        confirmLabel={t("disconnect")}
        destructive
        pending={isPending}
        onConfirm={disconnect}
      />
    </SectionCard>
  );
}

function Assistant({ grant, onDisconnect }: { grant: AgentGrantSummary; onDisconnect: () => void }) {
  const t = useTranslations("agentConnections");
  const locale = useLocale();
  const storeNames = new Intl.ListFormat(locale, { type: "conjunction" }).format(grant.stores.map((store) => store.name));
  const { lastUsedAt } = grant;
  return (
    <li className="flex items-start gap-3 px-3.5 py-3.5">
      <IconTile icon={Bot} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <bdi title={grant.name} className="min-w-0 truncate text-sm font-bold text-(--s-text)">
            {grant.name}
          </bdi>
          <SellerButton variant="mini" size="xs" className="text-destructive" aria-label={t("disconnectLabel", { name: grant.name })} onClick={onDisconnect}>
            {t("disconnect")}
          </SellerButton>
        </div>
        <p className="line-clamp-2 text-[12.5px] break-words text-(--s-body)" title={grant.allStores ? undefined : storeNames}>
          {grant.allStores ? t("allStores") : grant.stores.length ? t("stores", { count: grant.stores.length, names: storeNames }) : t("noStores")}
        </p>
        <ul aria-label={t("permissionsLabel")} className="flex flex-wrap gap-1.5">
          {grant.scopes.map((scope) => (
            <li key={scope}>
              <Tag tone={scope === "customers.read" ? "warning" : "muted"}>{t(`permissions.${scope.replace(".", "_")}`)}</Tag>
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-(--s-subtle)">
          <span>{t("connectedOn", { date: formatDate(grant.createdAt, locale) })}</span>
          <span>{lastUsedAt ? t.rich("lastUsed", { time: () => <TimeAgo value={lastUsedAt} /> }) : t("neverUsed")}</span>
        </p>
      </div>
    </li>
  );
}

/** Closed until the seller opens it. */
function Activity({ rows }: { rows: AgentActivityRow[] }) {
  const t = useTranslations("agentConnections.activity");
  return (
    <details className="group/details rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface)">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-(--s-r-row) px-3.5 text-(length:--s-fs-md) font-bold text-(--s-text) focus-visible:outline-[3px] focus-visible:outline-(--s-focus) [&::-webkit-details-marker]:hidden">
        {t("title", { count: rows.length })}
        <ChevronDown className="size-4 shrink-0 text-(--s-subtle) transition-transform duration-200 group-open/details:rotate-180" aria-hidden />
      </summary>
      <ul className="flex max-h-[460px] flex-col divide-y divide-(--s-line-soft) overflow-y-auto border-t border-(--s-line-soft)">
        {rows.map((row) => (
          <ActivityItem key={row.id} row={row} />
        ))}
      </ul>
    </details>
  );
}

function ActivityItem({ row }: { row: AgentActivityRow }) {
  const t = useTranslations("agentConnections");
  const { key, named } = toolLabelKey(row.tool);
  const reason = activityReasonKey(row.errorCode);
  return (
    <li className="flex items-start justify-between gap-3 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-(--s-text)">
          {t(`tools.${key}`)}
          {!named && (
            <code dir="ltr" className="block font-mono text-[11.5px] font-normal break-all text-(--s-subtle) rtl:text-right">
              {row.tool}
            </code>
          )}
        </p>
        <p className="flex flex-wrap gap-x-3 text-xs text-(--s-subtle)">
          <TimeAgo value={row.createdAt} />
          <bdi className="max-w-full truncate">{row.assistant}</bdi>
          {row.store && <bdi className="max-w-full truncate">{row.store.name}</bdi>}
        </p>
        {reason && <p className="text-pretty text-xs text-(--s-body)">{t(`reasons.${reason}`)}</p>}
      </div>
      <StatusBadge tone={ACTIVITY_TONES[row.status]}>{t(`results.${row.status}`)}</StatusBadge>
    </li>
  );
}
