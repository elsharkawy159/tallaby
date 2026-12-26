import type { CSSProperties } from "react";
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

type OrderStatus = "new" | "shipped" | "delivered";
type DemoOrder = { id: string; product: string; total: number; status: OrderStatus };

const STATUS_CLASS: Record<OrderStatus, string> = {
  new: "bg-tint-amber text-ink-900",
  shipped: "bg-[#e2ecfd] text-[#1d4fb8] dark:bg-[#1c3550] dark:text-[#a9c8ff]",
  delivered: "bg-[#dcf5e5] text-[#14653a] dark:bg-[#17382a] dark:text-[#7fe0a5]",
};

/** One of the order's things (bag, parcel): the outer box pops in once, the image inside drifts slowly (`.hero-float`). */
function Floating({ src, className, float }: { src: string; className: string; float: Record<`--float-${string}`, string> }) {
  return (
    <span className={cn("absolute z-[4] hidden motion-safe:animate-pop min-[901px]:block", className)}>
      <Image src={src} alt="" width={256} height={256} unoptimized className="hero-float block h-auto w-full" style={float as CSSProperties} />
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
        <div className="hidden w-[230px] flex-none bg-teal-950 px-3.5 py-5 text-sm font-semibold text-[#d5e2e5] min-[901px]:block">
          <Image src="/logo-white.png" alt="" width={94} height={24} className="mx-2 mb-[18px] block h-6 w-auto" />
          <div className="mb-3.5 flex items-center gap-2.5 rounded-xl bg-[#12343e] px-2.5 py-2">
            <span className="grid size-[30px] flex-none place-items-center rounded-[9px] bg-amber-600 font-bold text-teal-900">{tm("storeName").slice(0, 1)}</span>
            <span className="min-w-0 leading-[1.4] text-white">
              <span className="block truncate">{tm("storeName")}</span>
              <Ltr className="block truncate font-latin text-[10.5px] font-medium text-haze">{tm("storeUrl")}</Ltr>
            </span>
          </div>
          {NAV.map(({ key, icon: Icon }, index) => (
            <div key={key} className={cn("flex items-center gap-2.5 rounded-[10px] px-3 py-[7px]", index === 0 && "bg-amber-600 text-teal-900")}>
              <Icon className="size-[17px] flex-none" />
              <span className="truncate">{tm(`nav.${key}`)}</span>
            </div>
          ))}
        </div>

        <div className={cn("min-w-0 flex-1 bg-stage px-4 pt-5 min-[901px]:ps-7 min-[901px]:pt-[22px] min-[901px]:pb-[30px]", hasPhone ? "pb-14 min-[901px]:pe-24" : "pb-5 min-[901px]:pe-7")}>
          <div className="mb-[18px] flex items-center justify-between gap-3">
            <div>
              <strong className="block text-[22px] leading-normal font-bold text-ink-900">{t("greeting")}</strong>
              <span className="text-[13px] text-ink-500">{t("sample")}</span>
            </div>
            <MockChip className="text-[13px] text-ink-900">
              <span className="size-2 rounded-full bg-ok" />
              {t("live")}
            </MockChip>
          </div>
          <div className="grid grid-cols-2 gap-3 min-[1081px]:grid-cols-4">
            {KPIS.map(({ key, icon: Icon, value }) => (
              <div key={key} className="min-w-0 rounded-[14px] border border-line bg-surface px-4 py-3.5">
                <span className="flex items-start justify-between gap-1 text-[13px] text-ink-500">
                  {t(`kpi.${key}`)}
                  <Icon className="mt-0.5 size-[17px] flex-none text-ink-accent" />
                </span>
                <Num dir="ltr" className="mt-1 block text-[23px] leading-[1.4] font-bold text-ink-900 rtl:text-right">
                  {value}
                </Num>
              </div>
            ))}
          </div>
          <div className="mt-3.5 overflow-hidden rounded-2xl border border-line bg-surface">
            <strong className="block px-[18px] py-3 text-[15px] font-bold text-ink-900">{t("latest")}</strong>
            {orders.map((order, index) => (
              <div key={order.id} className={cn("flex items-center gap-3.5 border-t border-line px-[18px] py-[11px] text-sm", index === 0 && "bg-[#fffaf0] dark:bg-amber-600/[0.07]")}>
                <Ltr className="hidden font-latin font-semibold text-ink-500 min-[901px]:inline">{order.id}</Ltr>
                <span className="min-w-0 truncate font-semibold text-ink-900">{order.product}</span>
                <span className="ms-auto font-bold whitespace-nowrap text-ink-900">
                  <Num>{order.total}</Num> {t("egp")}
                </span>
                <span className={cn("w-[84px] flex-none rounded-full py-0.5 text-center text-xs font-bold", STATUS_CLASS[order.status])}>{t(`status.${order.status}`)}</span>
              </div>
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
        float={{ "--float-run": "9s", "--float-delay": "-2s", "--float-x": "3px", "--float-y": "-7px", "--float-turn": "3deg" }}
      />
      <Floating
        src="/marketing/home/home-hero-parcel.webp"
        className="-bottom-1.5 start-0 w-[124px] [animation-delay:450ms] min-[1281px]:-start-11"
        float={{ "--float-run": "12s", "--float-delay": "-7s", "--float-x": "-4px", "--float-y": "-5px", "--float-turn": "-2.5deg" }}
      />
    </div>
  );
}
