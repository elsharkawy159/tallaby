"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { Link, useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle, MapPin, Plug, Plus, Settings2, Truck } from "lucide-react";

import {
  isStoreAppLive,
  storeAppSettingsHref,
  storeAppsInGroup,
  type BostaAutoShip,
  type StoreApp,
} from "@workspace/lib/integrations";
import type { BostaOverview, ShipbluOverview, WassalhaOverview } from "@workspace/lib/integrations/server";
import { EmptyState, Note, OptionCard, OptionCards, SellerButton, StatusBadge } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { appCategoryHref } from "../apps/app-home.lib";
import { AppLogo } from "../apps/app-logo";
import { updateBostaSettings } from "../apps/_settings/bosta/bosta.server";
import { StepCard } from "./shipping-ui";

/** The App Center's shipping companies: the catalog's shipping group. */
const CARRIERS = storeAppsInGroup("shipping");

type CarrierState = "connected" | "error" | "incomplete" | "off";

const CARD =
  "flex min-w-0 flex-wrap items-center gap-3 rounded-[18px] border-[1.5px] border-(--s-line) bg-(--s-surface) p-3.5 transition-colors duration-150";

/**
 * Shipping › "Who delivers your orders?" (BS-07, F-12): the carriers this store
 * added, with their state and a link to their settings. More are added from the
 * App Center (F-207). Bosta also gets the
 * "create shipments" choice (its `autoShip`, the same setting as Apps › Bosta).
 */
export function ShippingCompaniesCard({
  storeId,
  bosta,
  wassalha,
  shipblu,
  readOnly,
}: {
  storeId: string;
  /** Null when Bosta is not connected (or the wizard was left before a pickup location). */
  bosta: BostaOverview | null;
  wassalha: WassalhaOverview | null;
  shipblu: ShipbluOverview | null;
  readOnly: boolean;
}) {
  const t = useTranslations("storeShipping.partner");
  const tApp = useTranslations("storeApps.providers");

  const stateOf = (app: StoreApp): CarrierState => {
    if (!isStoreAppLive(app)) return "off";
    if (app.key === "bosta") {
      if (!bosta) return "off";
      if (bosta.summary.status === "error") return "error";
      return bosta.summary.credentialsSaved && bosta.settings.pickupLocationId ? "connected" : "incomplete";
    }
    if (app.key === "wassalha") {
      if (!wassalha) return "off";
      return wassalha.settings ? "connected" : "incomplete";
    }
    if (app.key === "shipblu") {
      if (!shipblu) return "off";
      if (shipblu.summary.status === "error") return "error";
      return shipblu.summary.credentialsSaved ? "connected" : "incomplete";
    }
    return "off";
  };

  const added = CARRIERS.filter((app) => stateOf(app) !== "off");
  const bostaApp = CARRIERS.find((app) => app.key === "bosta");

  const browse = (
    <SellerButton asChild variant={added.length > 0 ? "outline" : "amber"} size="sm">
      <Link href={appCategoryHref(storeId, "shipping")}>
        <Plus aria-hidden />
        {t("addCompany")}
      </Link>
    </SellerButton>
  );

  return (
    <StepCard
      id="shipping-companies"
      title={t("whoTitle")}
      description={t("whoDescription")}
      action={added.length > 0 ? browse : undefined}
      className="[animation-delay:.1s]"
    >
      {added.length === 0 ? (
        <EmptyState icon={Truck} title={t("emptyTitle")} description={t("emptyBody")} action={browse} />
      ) : (
        <div className="grid grid-cols-2 gap-2.5 max-[720px]:grid-cols-1">
          {added.map((app) => {
            const state = stateOf(app);
            const href = storeAppSettingsHref(storeId, app);
            const managed = state === "connected" || state === "error";
            return (
              <div key={app.key} className={cn(CARD, state === "connected" && "border-success/30 bg-success-soft/40")}>
                <AppLogo app={app.key} connected={state === "connected"} className="size-11 rounded-(--s-r-field)" />
                <div className="min-w-0 flex-1 basis-40">
                  <b className="flex flex-wrap items-center gap-2 text-sm font-bold text-(--s-ink)">
                    {tApp(`${app.key}.name`)}
                    {state === "connected" && <StatusBadge tone="success">{t("connected")}</StatusBadge>}
                    {state === "error" && <StatusBadge tone="danger">{t("error")}</StatusBadge>}
                  </b>
                  <small className="block text-xs leading-[1.6] text-(--s-subtle)">
                    {app.key === "bosta" && state === "connected" && bosta?.settings.pickupLocationName ? (
                      <span className="flex min-w-0 items-center gap-1">
                        <MapPin className="size-3.5 shrink-0" aria-hidden />
                        <span dir="auto" className="truncate">
                          {bosta.settings.pickupLocationName}
                        </span>
                      </span>
                    ) : app.key === "wassalha" && state === "connected" ? (
                      t("wassalhaReady")
                    ) : (
                      t(`carrierBody.${app.key}`)
                    )}
                  </small>
                </div>
                {href && (
                  <SellerButton asChild variant={managed ? "mini" : "amber"} size="xs">
                    <Link href={href}>
                      {managed ? <Settings2 aria-hidden /> : <Plug aria-hidden />}
                      {t(managed ? "manageCarrier" : "finishSetupCarrier")}
                    </Link>
                  </SellerButton>
                )}
              </div>
            );
          })}
        </div>
      )}

      {bosta && bostaApp && stateOf(bostaApp) === "connected" && (
        <BostaAutoShipChoice storeId={storeId} initial={bosta.settings.autoShip} readOnly={readOnly} />
      )}

      <Note>{t("feesNote")}</Note>
    </StepCard>
  );
}

function BostaAutoShipChoice({ storeId, initial, readOnly }: { storeId: string; initial: BostaAutoShip; readOnly: boolean }) {
  const t = useTranslations("storeShipping.partner");
  const tErr = useTranslations("storeApps.errors");
  const router = useRouter();
  const [autoShip, setAutoShip] = useState<BostaAutoShip>(initial);
  const [isPending, startTransition] = useTransition();

  const choose = (value: string) => {
    const next: BostaAutoShip = value === "on_confirm" ? "on_confirm" : "manual";
    const previous = autoShip;
    setAutoShip(next);
    startTransition(async () => {
      const result = await updateBostaSettings(storeId, { autoShip: next });
      if (!result.success) {
        setAutoShip(previous);
        toast.error(tErr(result.error));
        return;
      }
      toast.success(next === "on_confirm" ? t("savedAuto") : t("savedManual"));
      router.refresh();
    }, () => setAutoShip(previous));
  };

  return (
    <fieldset className="flex min-w-0 flex-col gap-2.5" disabled={readOnly || isPending}>
      <legend className="mb-2.5 flex items-center gap-2 text-(length:--s-fs-md) font-bold text-(--s-text)">
        {t("autoShipTitle")}
        {isPending && <LoaderCircle className="size-4 animate-spin text-(--s-subtle)" aria-hidden />}
      </legend>
      <OptionCards>
        <OptionCard name="bosta-auto-ship" value="manual" checked={autoShip === "manual"} onChange={() => choose("manual")} title={t("manualTitle")} description={t("manualBody")} />
        <OptionCard name="bosta-auto-ship" value="on_confirm" checked={autoShip === "on_confirm"} onChange={() => choose("on_confirm")} title={t("autoTitle")} description={t("autoBody")} />
      </OptionCards>
    </fieldset>
  );
}
