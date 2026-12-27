"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { useTransition } from "@/hooks/use-transition";
import { Check, CircleCheck, Download, LoaderCircle, Plug, Settings2, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { AppId, AppSurface } from "@workspace/apps";
import { isPaidAppPricing } from "@workspace/lib/billing/app-pricing";
import { getStoreApp, storeAppPricing } from "@workspace/lib/integrations";
import { OptionCard, OptionCards, SellerButton } from "@/components/seller-ui";
import { Link, useRouter } from "@/i18n/navigation";
import { useAppPriceLabel, useInstallApp, WALLET_TOP_UP_HREF } from "../../(main)/stores/[storeId]/apps/app-install.client";
import { requestApp } from "../../(main)/stores/[storeId]/apps/apps.server";
import type { InstallOffer } from "./install-app.lib";

type StoreOption = {
  id: string;
  name: string;
  host: string;
  /** False: archived or suspended, shown but not selectable. */
  writable: boolean;
  offer: InstallOffer;
  freeWithPro: boolean;
  settingsHref: string | null;
};

const noop = () => () => {};
/** Opened by apps.tallaby.com as a pop-up, not as a page of its own (phones, blocked pop-ups). */
const useIsPopup = () => useSyncExternalStore(noop, () => window.opener !== null, () => false);

/** Pick a store and add the app to it (F-124), with the App Center's own actions and messages. */
export function InstallApp({
  app,
  logo,
  siteHref,
  stores,
  initialStoreId,
}: {
  app: { id: AppId; name: string; vendor: string; summary: string; surfaces: AppSurface[] };
  logo: React.ReactNode;
  /** The app's page on apps.tallaby.com. */
  siteHref: string;
  stores: StoreOption[];
  initialStoreId: string | null;
}) {
  const t = useTranslations("installApp");
  const tApps = useTranslations("storeApps");
  const tSurface = useTranslations("appCenter.surface");
  const router = useRouter();
  const groupId = useId();
  const popup = useIsPopup();
  const [storeId, setStoreId] = useState(initialStoreId);
  // The store it was just added to: the pop-up becomes "it's there", with the way to its settings.
  const [addedTo, setAddedTo] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const priceLabel = useAppPriceLabel();
  const install = useInstallApp(storeId ?? "");

  const store = stores.find((option) => option.id === storeId) ?? null;
  const offer = store?.offer ?? null;
  const pricing = storeAppPricing(getStoreApp(app.id)!);
  const paid = isPaidAppPricing(pricing);
  const price = priceLabel(pricing);

  const close = () => {
    window.close();
    // Not a pop-up, or the browser keeps it open (it signed in with Google on the way): back to the app's page.
    window.setTimeout(() => window.location.assign(siteHref), 250);
  };

  const onInstall = () => {
    if (!storeId || isPending) return;
    startTransition(async () => {
      if (await install(app.id).catch(() => (toast.error(tApps("errors.generic")), false))) setAddedTo(storeId);
    });
  };

  const onRequest = () => {
    if (!storeId || isPending) return;
    startTransition(async () => {
      const result = await requestApp(storeId, app.id).catch(() => ({ success: false, error: "generic" }) as const);
      if (!result.success) {
        toast.error(tApps(`errors.${result.error}`));
        return;
      }
      toast.success(tApps("appRequest.sent"));
      router.refresh();
    });
  };

  /** A dashboard page: in its own tab from the pop-up, which then closes. */
  const dashboardLink = (href: string, children: React.ReactNode) => (
    <SellerButton asChild className="w-full">
      <Link href={href} {...(popup && { target: "_blank", onClick: () => window.setTimeout(() => window.close(), 250) })}>
        {children}
      </Link>
    </SellerButton>
  );

  const added = stores.find((option) => option.id === addedTo);
  if (added) {
    return (
      <div role="status" className="flex flex-1 flex-col items-center justify-center gap-5 pb-16 text-center">
        <span className="relative">
          {logo}
          <CircleCheck aria-hidden className="absolute -end-2.5 -bottom-2.5 size-7 rounded-full bg-background fill-success text-background" />
        </span>
        <div>
          <h1 className="text-xl font-bold text-(--s-ink)">{t("done.title", { app: app.name })}</h1>
          <p className="mt-1 text-[14px] leading-[1.7] text-pretty text-(--s-muted)">{t(added.settingsHref ? "done.settings" : "done.ready", { store: added.name })}</p>
        </div>
        <div className="flex w-full max-w-[320px] flex-col gap-2">
          {added.settingsHref &&
            dashboardLink(
              added.settingsHref,
              <>
                <Settings2 aria-hidden />
                {t("openSettings")}
              </>,
            )}
          <SellerButton variant={added.settingsHref ? "outline" : undefined} className="w-full" onClick={close}>
            {t("close")}
          </SellerButton>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-4">
        {logo}
        <div className="min-w-0">
          <h1 className="text-[19px] leading-[1.5] font-bold text-(--s-ink)">{t("title", { app: app.name })}</h1>
          <p className="text-[13px] text-(--s-muted)">
            <bdi>{app.vendor}</bdi>
          </p>
        </div>
      </div>
      <p className="mt-4 text-[14px] leading-[1.8] text-pretty text-(--s-body)">{app.summary}</p>

      <div role="radiogroup" aria-labelledby={groupId} className="mt-5 flex flex-col gap-2">
        <b id={groupId} className="text-[13.5px] font-bold text-(--s-text)">
          {t("store")}
        </b>
        <OptionCards className="grid-cols-1">
          {stores.map((option) => (
            <OptionCard
              key={option.id}
              name={groupId}
              value={option.id}
              checked={option.id === storeId}
              disabled={!option.writable || isPending}
              onChange={() => setStoreId(option.id)}
              title={<span className="break-words">{option.name}</span>}
              description={
                <>
                  <bdi dir="ltr" className="break-all">
                    {option.host}
                  </bdi>
                  {!option.writable ? <> · {t("readOnly")}</> : option.offer === "added" ? <> · {t("added")}</> : null}
                </>
              }
            />
          ))}
        </OptionCards>
      </div>

      {(app.surfaces.length > 0 || paid) && (
        <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-[13.5px] leading-[1.7]">
          {app.surfaces.length > 0 && (
            <>
              <dt className="text-(--s-subtle)">{t("worksOn")}</dt>
              <dd className="font-semibold text-(--s-ink)">{app.surfaces.map((surface) => tSurface(surface.replaceAll(".", "_"))).join(t("separator"))}</dd>
            </>
          )}
          {paid && (
            <>
              <dt className="text-(--s-subtle)">{t("price")}</dt>
              <dd className="font-semibold text-(--s-ink)">{priceLabel(pricing, store?.freeWithPro)}</dd>
            </>
          )}
        </dl>
      )}

      {/* Stays in view in a short window with many stores. */}
      <div className="sticky bottom-0 mt-auto flex flex-col gap-2.5 bg-background pt-5 pb-2">
        {offer && (
          <p className="text-[13px] leading-[1.7] text-pretty text-(--s-muted)">
            {offer === "install"
              ? store?.freeWithPro
                ? tApps("appInstall.freeWithProBody", { price })
                : paid
                  ? tApps("appInstall.paidBody", { price })
                  : t("note.install")
              : t(`note.${offer}`, { app: app.name })}
          </p>
        )}
        {(offer === null || offer === "install") && (
          <SellerButton className="w-full" disabled={!offer || isPending} aria-busy={isPending} onClick={onInstall}>
            {isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Download aria-hidden />}
            {offer ? t("install") : t("pickStore")}
          </SellerButton>
        )}
        {(offer === "connect" || offer === "open" || offer === "added") &&
          (store?.settingsHref ? (
            dashboardLink(
              store.settingsHref,
              <>
                {offer === "connect" ? <Plug aria-hidden /> : <Settings2 aria-hidden />}
                {t(offer === "connect" ? "connect" : offer === "open" ? "open" : "openSettings")}
              </>,
            )
          ) : (
            <SellerButton variant="outline" className="w-full" onClick={close}>
              <Check aria-hidden />
              {t("close")}
            </SellerButton>
          ))}
        {offer === "top_up" &&
          dashboardLink(
            WALLET_TOP_UP_HREF,
            <>
              <Wallet aria-hidden />
              {tApps("appInstall.topUp")}
            </>,
          )}
        {offer === "request" && (
          <SellerButton className="w-full" disabled={isPending} aria-busy={isPending} onClick={onRequest}>
            {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            {t("request")}
          </SellerButton>
        )}
        {(offer === "requested" || offer === "unavailable") && (
          <SellerButton variant="outline" className="w-full" onClick={close}>
            {t("close")}
          </SellerButton>
        )}
      </div>
    </>
  );
}
