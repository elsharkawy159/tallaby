import { cacheLife } from "next/cache";
import Image from "next/image";
import { AppWindow, Banknote, Eye, Globe, LayoutDashboard, Megaphone, Package, Percent, Settings, ShoppingBag, Truck, Wallet, type LucideIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Ltr, Num } from "@/components/marketing/site/layout-primitives";
import { getTemplateGallery } from "@/lib/marketing/templates.server";
import { MockChip } from "./home-card";
import { HeroPhoneScreen } from "./hero-phone.client";
import { type HeroPhoneShot, heroPhoneShots } from "./hero-phone.lib";
import { OrderRow, type DemoOrder } from "./order-row";

/** The sidebar: the seller dashboard's top-level entries, in its order (apps/dashboard sidebar.config.ts). */
const NAV: { key: string; icon: LucideIcon }[] = [
  { key: "dashboard", icon: LayoutDashboard },
  { key: "products", icon: Package },
  { key: "orders", icon: ShoppingBag },
  { key: "shipping", icon: Truck },
  { key: "wallet", icon: Wallet },
  { key: "design", icon: Globe },
  { key: "marketing", icon: Megaphone },
  { key: "apps", icon: AppWindow },
  { key: "settings", icon: Settings },
];

/** Sample figures: the demo says so under its greeting. */
const KPIS = [
  { key: "sales", icon: Banknote, value: "12,480" },
  { key: "orders", icon: ShoppingBag, value: "36" },
  { key: "visits", icon: Eye, value: "1,200" },
  { key: "conversion", icon: Percent, value: "3%" },
] as const;

/** One of the order's things (bag, parcel): it pops in once. */
function Floating({ src, className }: { src: string; className: string }) {
  return (
    <span className={cn("absolute z-[4] hidden motion-safe:animate-pop min-[901px]:block", className)}>
      <Image src={src} alt="" width={256} height={256} unoptimized className="block h-auto w-full" />
    </span>
  );
}

/**
 * The phone's shots: a new random set every minute (`minute`, the home page's old
 * `revalidate = 60`), cached because a static page can't draw random numbers while
 * it is prerendered.
 */
async function getHeroPhoneShots(locale: string): Promise<HeroPhoneShot[]> {
  "use cache";
  cacheLife("minute");
  return heroPhoneShots(await getTemplateGallery(locale));
}

/**
 * The hero's stage (owner's redesign, 2026-12-26): the seller's dashboard with
 * sample figures, marked as such, and the store on a phone over its end corner.
 * The phone shows a real theme that scrolls itself, a different one on every
 * load (owner, 2026-11-17; HeroPhoneScreen). Up to 900 px the sidebar is
 * hidden and the phone stands under the dashboard.
 */
export async function HeroDemo() {
  const locale = await getLocale();
  const [t, tm, phoneShots] = await Promise.all([getTranslations("home.demo.hero"), getTranslations("home.hero.mockup"), getHeroPhoneShots(locale)]);
  const hasPhone = phoneShots.length > 0;
  const orders = t.raw("orders") as DemoOrder[];

  return (
    <div aria-hidden className={cn("relative mx-auto mt-12 w-full max-w-[1192px] text-start text-ink-700 min-[901px]:ps-10 min-[901px]:pb-14", hasPhone ? "min-[901px]:pe-[190px]" : "min-[901px]:pe-10")}>
      <div className="flex overflow-hidden rounded-card border border-line bg-surface shadow-stage">
        {/* Dark in both themes, like the real one. */}
        <div className="hidden w-[230px] flex-none bg-teal-950 px-3.5 py-5 text-sm text-[#d5e2e5] min-[901px]:block">
          <Image src="/logo-white.png" alt="" width={94} height={24} className="mx-2 mb-[18px] block h-6 w-auto" />
          <div className="mb-3.5 flex items-center gap-2.5 rounded-xl bg-[#12343e] px-2.5 py-2">
            <span className="grid size-[30px] flex-none place-items-center rounded-xl bg-amber-600 text-teal-900">{tm("storeName").slice(0, 1)}</span>
            <span className="min-w-0 leading-[1.4] text-white">
              <span className="block truncate">{tm("storeName")}</span>
              <Ltr className="block truncate font-latin text-[12px] text-haze">{tm("storeUrl")}</Ltr>
            </span>
          </div>
          {NAV.map(({ key, icon: Icon }, index) => (
            <div key={key} className={cn("flex items-center gap-2.5 rounded-xl px-3 py-[7px]", index === 0 && "bg-amber-600 text-teal-900")}>
              <Icon className="size-[17px] flex-none" />
              <span className="truncate">{tm(`nav.${key}`)}</span>
            </div>
          ))}
        </div>

        <div className={cn("min-w-0 flex-1 bg-stage px-4 pt-5 min-[901px]:ps-7 min-[901px]:pt-[22px] min-[901px]:pb-[30px]", hasPhone ? "pb-14 min-[901px]:pe-24" : "pb-5 min-[901px]:pe-7")}>
          <div className="mb-[18px] flex items-center justify-between gap-3">
            <div>
              <strong className="block text-[24px] leading-normal font-bold text-ink-900">{t("greeting")}</strong>
              <span className="text-[14px] text-ink-500">{t("sample")}</span>
            </div>
            <MockChip className="text-[14px] text-ink-900">
              <span className="size-2 rounded-full bg-ok" />
              {t("live")}
            </MockChip>
          </div>
          <div className="grid grid-cols-2 gap-3 min-[1081px]:grid-cols-4">
            {KPIS.map(({ key, icon: Icon, value }) => (
              <div key={key} className="min-w-0 rounded-xl border border-line bg-surface px-4 py-3.5">
                <span className="flex items-start justify-between gap-1 text-[14px] text-ink-500">
                  {t(`kpi.${key}`)}
                  <Icon className="mt-0.5 size-[17px] flex-none text-ink-accent" />
                </span>
                <Num dir="ltr" className="mt-1 block text-[24px] leading-[1.4] font-bold text-ink-900 rtl:text-right">
                  {value}
                </Num>
              </div>
            ))}
          </div>
          <div className="mt-3.5 overflow-hidden rounded-2xl border border-line bg-surface">
            <strong className="block px-[18px] py-3 text-[16px] font-normal text-ink-900">{t("latest")}</strong>
            {orders.map((order) => (
              <OrderRow key={order.id} order={order} labels={{ currency: t("egp"), status: t(`status.${order.status}`) }} showId className="border-t border-line px-[18px]" />
            ))}
          </div>
        </div>
      </div>

      {hasPhone ? (
        <div className="relative z-[3] mx-auto -mt-10 w-[226px] overflow-hidden rounded-[38px] border-8 border-[#071b21] bg-[#071b21] shadow-stage outline outline-line min-[901px]:absolute min-[901px]:end-9 min-[901px]:bottom-0 min-[901px]:mt-0">
          <HeroPhoneScreen shots={phoneShots} className="h-[446px] rounded-[30px]" />
        </div>
      ) : null}

      <Floating
        src="/marketing/home/home-hero-bag.webp"
        className="end-[88px] -top-[34px] w-[120px] [animation-delay:300ms]"
      />
      <Floating
        src="/marketing/home/home-hero-parcel.webp"
        className="-bottom-1.5 start-0 w-[124px] [animation-delay:450ms] min-[1281px]:-start-11"
      />
    </div>
  );
}
