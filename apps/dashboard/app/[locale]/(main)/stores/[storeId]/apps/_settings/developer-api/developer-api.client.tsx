"use client";

import { useLocale, useTranslations } from "next-intl";
import { Code2 } from "lucide-react";
import { PlanLockCard } from "@/components/dashboard/plan-lock-card";
import { Note, SectionCard } from "@/components/seller-ui";
import { formatNumber } from "@/lib/i18n/format";
import { CopyBox } from "../copy-box.client";
import { LearnMoreLink } from "../learn-more-link";
import { ApiKeysCard } from "./api-keys.client";
import type { DeveloperApiScreen } from "./developer-api.dto";
import { API_BASE_URL } from "./developer-api.lib";
import { WebhooksCard } from "./webhooks.client";

/** Store › Apps › API and webhooks (ROADMAP.md F-17d): the address and limits, this store's keys, then its webhooks. */
export function DeveloperApiApp({
  storeId,
  storeName,
  readOnly,
  screen,
}: {
  storeId: string;
  storeName: string;
  readOnly: boolean;
  screen: DeveloperApiScreen;
}) {
  const t = useTranslations("developerApi");
  const locale = useLocale();
  // On a plan without the API, only what the store already has stays listed, to stop or delete it.
  const locked = screen.locked !== false;
  const showKeys = !locked || screen.keys === null || screen.keys.length > 0;
  const showWebhooks = !locked || screen.webhooks.state === "error" || (screen.webhooks.state === "ready" && screen.webhooks.list.length > 0);

  return (
    <div data-clarity-mask="true" className="flex min-w-0 flex-col gap-5">
      {readOnly && <Note tone="amber">{t("readOnly")}</Note>}

      {screen.locked && <PlanLockCard feature="developerApi" isOwner paused={screen.locked.paused} />}

      {showKeys && <SectionCard icon={Code2} title={t("address.title")} description={t("address.description")}>
        <CopyBox value={API_BASE_URL} />
        <div className="flex flex-col gap-2">
          <h3 className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("limits.title")}</h3>
          <dl className="grid grid-cols-3 gap-2 max-[600px]:grid-cols-1 max-[600px]:gap-0">
            {(["perMinute", "perDay", "changesPerMinute"] as const).map((limit) => (
              <div
                key={limit}
                className="flex items-baseline justify-between gap-3 py-1 min-[601px]:flex-col-reverse min-[601px]:items-start min-[601px]:gap-0 min-[601px]:rounded-[14px] min-[601px]:bg-(--s-tint) min-[601px]:px-3.5 min-[601px]:py-2.5"
              >
                <dt className="text-[12.5px] text-(--s-muted)">{t(`limits.${limit}`)}</dt>
                <dd className="font-montserrat text-(length:--s-fs-sub) font-bold text-(--s-ink) tabular-nums">{formatNumber(screen.limits[limit], locale)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <LearnMoreLink href={screen.docs.api} />
      </SectionCard>}

      {showKeys && <ApiKeysCard storeId={storeId} storeName={storeName} keys={screen.keys} readOnly={readOnly} canAdd={!locked} />}
      {showWebhooks && <WebhooksCard storeId={storeId} webhooks={screen.webhooks} docsHref={screen.docs.webhooks} readOnly={readOnly} canAdd={!locked} />}
    </div>
  );
}
