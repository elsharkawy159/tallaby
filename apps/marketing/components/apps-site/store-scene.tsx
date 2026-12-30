import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Banknote, RotateCcw, Ruler, ShoppingBag, Star } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import type { AppId } from "@workspace/apps";
import { cn } from "@workspace/ui/lib/utils";
import { manifestOf } from "@/lib/apps-site/apps-catalog";
import { appPath, appsPath } from "@/lib/apps-site/apps-urls.lib";
import { AppLogo } from "./app-logo";

/** The apps this drawing of a product page shows. */
const HOME_APPS = ["languages", "sales_popup", "quantity_offers", "cross_sell", "whatsapp_button"] as const satisfies readonly AppId[];
/** Drawn only on their own page: the home page's picture is full enough. */
const OWN_PAGE_APPS = ["countdown_bar", "reviews", "size_chart", "trust_badges"] as const satisfies readonly AppId[];
const SCENE_APPS = [...HOME_APPS, ...OWN_PAGE_APPS] as const;
type SceneApp = (typeof SCENE_APPS)[number];

export const isSceneApp = (id: AppId): id is SceneApp => (SCENE_APPS as readonly AppId[]).includes(id);

/**
 * A store's product page with what our apps add to it, each part tagged with
 * its app. On the home page the tags link to the apps; on an app's own page
 * (`only`) its part stands out and the rest fades, or it is added when the
 * home page's picture doesn't have it (OWN_PAGE_APPS).
 */
export async function StoreScene({ only, className }: { only?: SceneApp; className?: string }) {
  const [locale, t, tNames] = await Promise.all([getLocale(), getTranslations("apps.scene"), getTranslations("apps.scene.tags")]);

  const part = (id: SceneApp, tagClass: string, className: string, children: React.ReactNode) => {
    const shown = !only || only === id;
    const tag = (
      <>
        <AppLogo id={id} size={20} />
        {tNames(id)}
      </>
    );
    const tagStyle = cn(
      "absolute z-10 inline-flex h-[30px] items-center gap-1.5 rounded-full border border-line-strong bg-surface ps-1.5 pe-3 text-[12.5px] font-bold whitespace-nowrap text-ink-900 shadow-lift",
      tagClass,
    );
    return (
      <div className={cn("relative", className, !shown && "opacity-35")}>
        {children}
        {!shown ? null : only ? (
          <span className={tagStyle}>{tag}</span>
        ) : (
          <Link
            href={appsPath(locale, appPath(manifestOf(id).slug))}
            className={cn(
              tagStyle,
              // A bigger target than the tag looks.
              "outline-none after:absolute after:-inset-2 hover:border-ink-brand hover:no-underline focus-visible:ring-[3px] focus-visible:ring-teal-500",
            )}
          >
            {tag}
          </Link>
        )}
      </div>
    );
  };
  const rest = only ? "opacity-35" : "";

  return (
    <figure aria-label={t("label")} className={cn("relative mx-auto w-full max-w-[440px] rounded-[26px] border border-line-strong bg-surface p-4 text-ink-900 shadow-stage", className)}>
      {only === "countdown_bar"
        ? part(
            "countdown_bar",
            "-top-[24px] start-3",
            "mb-4",
            <span aria-hidden className="flex items-center justify-center gap-4 rounded-xl bg-teal-900 px-3 pt-3.5 pb-2.5 text-white">
              <b className="text-[13px] font-bold">{t("countdown")}</b>
              <span className="text-[15px] font-bold tabular-nums" dir="ltr">
                02 : 14 : 36
              </span>
            </span>,
          )
        : null}
      <div className="flex items-center justify-between gap-3 px-1">
        <span aria-hidden className={cn("text-[17px] font-bold", rest)}>
          {t("store")}
        </span>
        <div className="flex items-center gap-3">
          {part(
            "languages",
            "-top-[31px] end-0",
            "",
            <span aria-hidden className="flex rounded-full bg-tint p-0.5 text-[12px] font-semibold">
              <span className="rounded-full bg-surface px-2.5 leading-[24px]">عربي</span>
              <span className="px-2.5 leading-[24px] text-ink-500">EN</span>
            </span>,
          )}
          <ShoppingBag aria-hidden className={cn("size-[18px]", rest)} />
        </div>
      </div>

      <div className="relative mt-4 h-[212px] rounded-[18px] bg-tint">
        <Image src="/marketing/home/home-hero-bag.webp" alt="" width={200} height={200} priority={!only} className={cn("mx-auto h-full w-auto object-contain py-2", rest)} />
        <div className="absolute start-3 bottom-3">
          {part(
            "sales_popup",
            "-top-[22px] start-2",
            "",
            <span aria-hidden className="flex items-center gap-2.5 rounded-xl bg-surface py-2.5 ps-2.5 pe-4 shadow-lift">
              <Image src="/marketing/home/home-hero-bag.webp" alt="" width={34} height={34} className="rounded-lg bg-tint" />
              <span className="text-[12px] leading-[1.5]">
                <b className="block font-bold">{t("popup")}</b>
                <span className="text-ink-500">{t("popupTime")}</span>
              </span>
            </span>,
          )}
        </div>
      </div>

      <div aria-hidden className={cn("mt-4 flex items-baseline justify-between gap-3 px-1", rest)}>
        <span className="text-[16px] font-bold">{t("product")}</span>
        <span className="text-[15px] font-bold">{t("price")}</span>
      </div>

      {only === "reviews"
        ? part(
            "reviews",
            "-top-[4px] end-0",
            "mt-2 w-full px-1",
            <span aria-hidden className="flex items-center gap-1.5 text-[13px]">
              <span className="flex gap-0.5 text-[#f2a51f]">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} className="size-4" fill="currentColor" strokeWidth={0} />
                ))}
              </span>
              <span className="text-ink-600">{t("reviews")}</span>
            </span>,
          )
        : null}
      {only === "size_chart"
        ? part(
            "size_chart",
            "-top-[4px] end-0",
            "mt-2 w-full px-1",
            <span aria-hidden className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-brand underline underline-offset-4">
              <Ruler className="size-4" />
              {t("size")}
            </span>,
          )
        : null}

      {part(
        "quantity_offers",
        "-top-[23px] end-3",
        "mt-7",
        <div aria-hidden className="grid grid-cols-2 gap-2 text-[13px]">
          <span className="rounded-xl border border-line-strong px-3 py-2.5 leading-[1.5]">
            <b className="block font-semibold">{t("one")}</b>
            <span className="text-ink-500">{t("price")}</span>
          </span>
          <span className="rounded-xl border-2 border-ink-brand bg-tint px-3 py-2 leading-[1.6]">
            <b className="block font-semibold">{t("two")}</b>
            <span className="text-ink-brand">{t("twoSave")}</span>
          </span>
        </div>,
      )}

      <span aria-hidden className={cn("mt-3 grid h-11 place-items-center rounded-xl bg-teal-900 text-[14px] font-bold text-white", rest)}>
        {t("add")}
      </span>
      {only === "trust_badges"
        ? part(
            "trust_badges",
            "-top-[22px] end-3",
            "mt-7",
            <span aria-hidden className="grid grid-cols-2 gap-3 rounded-xl border border-line-strong px-3 pt-4 pb-3 text-[13px] font-semibold">
              <span className="flex items-center gap-2">
                <Banknote className="size-[18px] flex-none text-ink-brand" />
                {t("badgeCash")}
              </span>
              <span className="flex items-center gap-2">
                <RotateCcw className="size-[18px] flex-none text-ink-brand" />
                {t("badgeExchange")}
              </span>
            </span>,
          )
        : null}

      <div className="mt-6 flex items-end gap-3">
        {part(
          "cross_sell",
          "-top-[19px] start-3",
          "min-w-0 flex-1",
          <span aria-hidden className="block rounded-xl border border-dashed border-ink-400 px-3 pt-4 pb-2.5 text-[13px] leading-[1.6]">
            <b className="block font-semibold">{t("cross")}</b>
            <span className="text-ink-brand">{t("crossSave")}</span>
          </span>,
        )}
        {part(
          "whatsapp_button",
          "-top-[26px] end-0",
          "",
          <span aria-hidden className="grid size-[52px] place-items-center rounded-full bg-[#25D366] text-white shadow-lift">
            <WhatsAppIcon fill="currentColor" className="size-6" />
          </span>,
        )}
      </div>
    </figure>
  );
}
