import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { DEFAULT_CURRENCY, parseStoreCurrency } from "@workspace/lib";
import { getStoreShipping } from "@workspace/lib/stores/server";
import { parseShippingMode, resolveShippingMode } from "@workspace/lib/shipping/mode";
import { getBostaOverview, getWassalhaOverview } from "@workspace/lib/integrations/server";
import { childrenOf, EGYPT, placeChain, placeLabel } from "@workspace/lib/places";
import {
  findZoneForPlace,
  templateZones,
  ZONE_GOVERNORATES,
  type ShippingTemplate,
} from "@workspace/lib/shipping/store-zones";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { StoreSiteStatusNote } from "@/components/stores/store-site-status-note";
import { loadStoreSettingsPage } from "@/lib/stores/store-page.server";
import { cn } from "@/lib/utils";
import { TutorialVideoButton } from "@/components/tutorials/tutorial-video-button.client";
import { ListCardSkeleton } from "@/app/[locale]/(main)/_components/home.skeletons";
import { StoreShippingSettings } from "../../shipping/shipping.client";
import { currencyCountry, type CoverageItem, type TemplateOption, type ZoneView } from "../../shipping/shipping.dto";
import { SettingsPageIntro } from "../settings-page-intro";
import { Note } from "@/components/seller-ui";
import { ShippingRulesData } from "../../shipping/rules.data";

export const instant = true;

type StoreParams = Promise<{ storeId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeShipping");
  return { title: t("pageTitle") };
}

/**
 * Store settings › Delivery prices (F-145c; was Store › Shipping at
 * /stores/<id>/shipping, which redirects here). The title is in the static
 * shell; the zones and carriers stream. #free-shipping is the free delivery
 * and minimum order card.
 */
export default function StoreDeliverySettingsPage({ params }: { params: StoreParams }) {
  const t = useTranslations("storeShipping");
  return (
    <>
      <SettingsPageIntro title={t("pageTitle")} description={t("pageDescription")} actions={<TutorialVideoButton video="T-06" />} />
      <Suspense fallback={<ListCardSkeleton rows={6} />}>
        <StoreShippingContent params={params} />
      </Suspense>
    </>
  );
}

async function StoreShippingContent({ params }: { params: StoreParams }) {
  const { storeId } = await params;
  const { store } = await loadStoreSettingsPage(storeId, "store.settings");
  const [shipping, bosta, wassalha] = await Promise.all([
    getStoreShipping(store.sellerId, store.id),
    getBostaOverview(store.sellerId, store.id),
    getWassalhaOverview(store.sellerId, store.id),
  ]);
  if (!shipping) notFound();

  const locale = await getLocale();
  const money = parseStoreCurrency(store.settings);
  // Egypt's governorates and Tallaby's rates are Egyptian: another currency starts from its own country.
  const egyptian = money.currency === DEFAULT_CURRENCY;
  const country = currencyCountry(money.currency);
  // Template zone names are saved in both languages, so build them with both translators.
  const [tAr, tEn] = await Promise.all([
    getTranslations({ locale: "ar", namespace: "storeShipping" }),
    getTranslations({ locale: "en", namespace: "storeShipping" }),
  ]);

  const templates: TemplateOption[] = (egyptian ? (["tallaby_rates", "egypt_flat", "cairo_giza"] as const satisfies ShippingTemplate[]) : []).map(
    (id) => {
      if (id === "egypt_flat") {
        return { id, names: [{ nameAr: tAr("templates.egyptFlat.zoneName"), nameEn: tEn("templates.egyptFlat.zoneName") }], prices: null };
      }
      const groups = templateZones(id, {});
      const names = groups.map((g) =>
        id === "tallaby_rates"
          ? { nameAr: tAr("defaultZoneName", { price: g.price }), nameEn: tEn("defaultZoneName", { price: g.price }) }
          : { nameAr: tAr("templates.cairoGiza.zoneName"), nameEn: tEn("templates.cairoGiza.zoneName") },
      );
      const prices = groups.map((g) => g.price);
      return { id, names, prices: { min: Math.min(...prices), max: Math.max(...prices) } };
    },
  );

  // Labels and "overrides" hints are computed here so the list needs no place data in the browser.
  const zones: ZoneView[] = shipping.zones.map((zone) => {
    let overrides: string | null = null;
    if (zone.enabled) {
      const others = shipping.zones.filter((z) => z.id !== zone.id);
      for (const place of zone.places) {
        const parent = placeChain(place)[1];
        const found = parent ? findZoneForPlace(others, parent) : null;
        if (found) {
          overrides = (!locale.startsWith("ar") && found.zone.nameEn) || found.zone.nameAr;
          break;
        }
      }
    }
    return { zone, chips: zone.places.map((key) => ({ key, label: placeLabel(key, locale) })), overrides };
  });

  const enabledZones = shipping.zones.filter((z) => z.enabled);
  const coverageKeys = egyptian ? ZONE_GOVERNORATES.map((g) => `${EGYPT}/${g}`) : country ? childrenOf(country).map((p) => p.key) : [];
  const coverage: CoverageItem[] = coverageKeys.map((key) => {
    const found = findZoneForPlace(enabledZones, key);
    return {
      key,
      label: placeLabel(key, locale),
      price: found ? found.zone.price : null,
      zoneName: found ? (!locale.startsWith("ar") && found.zone.nameEn) || found.zone.nameAr : null,
      partial: !found && enabledZones.some((z) => z.places.some((place) => place.startsWith(`${key}/`))),
    };
  });

  // How the store delivers (owner, 2026-11-27): the saved choice, else inferred from what it already set up
  // (the same rule as getStoreShippingMode, from the data this page loads anyway). Null: not chosen yet.
  const hasCarrier = [bosta, wassalha].some((carrier) => carrier !== null && carrier.summary.status !== "disconnected");
  const mode = resolveShippingMode(parseShippingMode(store.settings), { hasCarrier, hasZones: shipping.zones.length > 0 });

  const [t, tRules] = await Promise.all([getTranslations("storeShipping"), getTranslations("storeShippingRules")]);
  const offline = store.siteStatus === "unpublished" || store.siteStatus === "draft";

  return (
    <>
      {offline && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[18px] border px-4 py-3",
            store.siteStatus === "unpublished"
              ? "border-destructive/25 bg-destructive-soft"
              : "border-(--tallaby-amber-100) bg-accent-soft dark:border-transparent",
          )}
        >
          <StoreSiteStatusNote siteStatus={store.siteStatus} className="text-[13px]" />
          <Link
            href={`/stores/${store.id}/website`}
            className={cn(
              "text-[13px] font-bold whitespace-nowrap underline-offset-2 hover:underline max-[600px]:inline-flex max-[600px]:min-h-10 max-[600px]:items-center",
              store.siteStatus === "unpublished" ? "text-destructive" : "text-accent-ink",
            )}
          >
            {t("manageSite")}
          </Link>
        </div>
      )}
      <StoreShippingSettings
        storeId={store.id}
        settings={shipping.settings}
        money={money}
        country={country}
        countryName={country && !egyptian ? placeLabel(country, locale) : null}
        zones={zones}
        coverage={coverage}
        templates={templates}
        bosta={bosta}
        wassalha={wassalha}
        mode={mode}
        rules={
          // Price rules change only the seller's own zone prices (F-150e, spec §3 non-goals).
          shipping.settings.method === "own" ? (
            <Suspense fallback={<ListCardSkeleton rows={3} />}>
              <ShippingRulesData
                sellerId={store.sellerId}
                storeId={store.id}
                money={money}
                zones={shipping.zones}
                storeFreeOver={shipping.settings.freeShippingOver}
                readOnly={store.status !== "active"}
              />
            </Suspense>
          ) : (
            <Note>{tRules("hiddenNote")}</Note>
          )
        }
        readOnly={store.status !== "active"}
      />
    </>
  );
}
