import type { CSSProperties } from "react";
import { cacheLife } from "next/cache";
import Image from "next/image";
import {
  AppWindow,
  Banknote,
  Bell,
  ChevronsUpDown,
  Eye,
  Globe,
  LayoutDashboard,
  Megaphone,
  Menu,
  Package,
  Percent,
  Search,
  Settings,
  ShoppingBag,
  Truck,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Ltr } from "@/components/marketing/site/layout-primitives";
import { getTemplateGallery } from "@/lib/marketing/templates.server";
import { HeroPhoneScreen } from "./hero-phone.client";
import { type HeroPhoneShot, heroPhoneShots } from "./hero-phone.lib";

/** The order list's rows: each row's placeholder text width and its status pill's tint (pending, shipped, delivered). */
const ROWS = [
  { width: "w-[46%]", badge: "bg-[#fff4dc] dark:bg-amber-600/25" },
  { width: "w-[38%]", badge: "bg-[#e8f1fb] dark:bg-[#1d5fa8]/30" },
  { width: "w-[52%]", badge: "bg-[#e5f6ea] dark:bg-[#15803d]/25" },
  { width: "w-[34%]", badge: "bg-[#e5f6ea] dark:bg-[#15803d]/25" },
];

/** A grey placeholder line standing in for text or a figure. */
function Bar({ className }: { className: string }) {
  return <span className={cn("block rounded-full bg-ink-900/[0.07] dark:bg-white/10", className)} />;
}

/**
 * The seller dashboard's sidebar (apps/dashboard sidebar.config.ts): the same top-level entries,
 * icons and section headings, in its order. `heading` starts a section.
 */
type NavRow = { key: string; icon?: LucideIcon; heading?: true; active?: true };
const NAV: NavRow[] = [
  { key: "dashboard", icon: LayoutDashboard, active: true },
  { key: "sectionSell", heading: true },
  { key: "products", icon: Package },
  { key: "orders", icon: ShoppingBag },
  { key: "shipping", icon: Truck },
  { key: "wallet", icon: Wallet },
  { key: "sectionStore", heading: true },
  { key: "design", icon: Globe },
  { key: "marketing", icon: Megaphone },
  { key: "apps", icon: AppWindow },
  { key: "settings", icon: Settings },
];

/** One of the order's things (bag, parcel): the outer box pops in once, the image inside drifts slowly (`.hero-float`). */
function Floating({ src, className, float }: { src: string; className: string; float: Record<`--float-${string}`, string> }) {
  return (
    <span className={cn("absolute z-[2] block motion-safe:animate-pop", className)}>
      <Image src={src} alt="" width={256} height={256} unoptimized className="hero-float block h-auto w-full" style={float as CSSProperties} />
    </span>
  );
}

/**
 * The dashboard's sidebar. Like the real one it is dark in both themes (`teal-950`, a dark band), with the
 * active item on the light teal of the dashboard's dark frame. Hidden on phones (the top bar shows the menu
 * button instead), an icon rail from 641 px and the full sidebar from 1081 px, as the real one collapses.
 */
function DemoSidebar({ label, storeName, storeUrl }: { label: (key: string) => string; storeName: string; storeUrl: string }) {
  return (
    <div className="hidden w-[60px] shrink-0 flex-col gap-0.5 overflow-hidden bg-teal-950 px-2 pb-3 text-ink-on-dark min-[641px]:flex min-[1081px]:w-[200px] min-[1081px]:px-3">
      <div className="flex h-[50px] shrink-0 items-center justify-center min-[1081px]:justify-start min-[1081px]:px-1">
        <Image src="/logo-mark.png" alt="" width={28} height={28} className="size-7 rounded-lg min-[1081px]:hidden" />
        <Image src="/logo-white.png" alt="" width={94} height={24} className="hidden h-6 w-auto min-[1081px]:block" />
      </div>
      {/* The store switcher: the selected store's initial, name and link. */}
      <div className="mb-2 flex items-center justify-center gap-2 rounded-xl bg-white/[0.06] p-1.5 min-[1081px]:justify-start">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-amber-600 text-[12px] font-bold text-teal-950">{storeName.slice(0, 1)}</span>
        <span className="hidden min-w-0 flex-1 min-[1081px]:block">
          <b className="block truncate text-[12px] font-bold text-white">{storeName}</b>
          <Ltr className="block truncate text-[10.5px] text-teal-300">{storeUrl}</Ltr>
        </span>
        <ChevronsUpDown className="hidden size-3.5 shrink-0 text-teal-300 min-[1081px]:block" />
      </div>
      {NAV.map(({ key, icon: Icon, heading, active }) =>
        heading ? (
          <span key={key} className="hidden px-2.5 pt-2 pb-0.5 text-[10.5px] font-semibold text-teal-300 min-[1081px]:block">
            {label(key)}
          </span>
        ) : (
          <span
            key={key}
            className={cn(
              "relative flex h-[30px] shrink-0 items-center justify-center gap-2.5 rounded-[10px] text-[12px] font-medium min-[1081px]:justify-start min-[1081px]:px-2.5",
              active ? "bg-[#4fa3b8] font-bold text-teal-950" : "text-ink-on-dark",
            )}
          >
            {Icon && <Icon className={cn("size-4 shrink-0", !active && "text-teal-300")} />}
            <span className="hidden min-w-0 flex-1 truncate min-[1081px]:block">{label(key)}</span>
          </span>
        ),
      )}
    </div>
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
 * The hero's stage: the seller's dashboard, where an order has just landed,
 * and the store on a phone. The dashboard is a simple coded mockup of the real
 * seller dashboard (its sidebar, top bar, greeting, stat cards and order list)
 * with grey placeholder lines instead of figures, amounts or orders (owner,
 * 2026-12-02: a simple look at the dashboard, no numbers or data). The phone
 * shows a real template that scrolls itself, a different one on every load
 * (owner, 2026-11-17; HeroPhoneScreen).
 */
export async function HeroDemo() {
  const locale = await getLocale();
  const [t, tm, phoneShots] = await Promise.all([getTranslations("home.demo.hero"), getTranslations("home.hero.mockup"), getHeroPhoneShots(locale)]);
  const hasPhone = phoneShots.length > 0;
  const kpis = [
    { label: t("kpi.sales"), icon: Banknote },
    { label: t("kpi.orders"), icon: ShoppingBag },
    { label: t("kpi.visits"), icon: Eye, wide: true },
    { label: t("kpi.conversion"), icon: Percent, wide: true },
  ];

  return (
    // The bottom margin clears what hangs below the dashboard (the phone, the bag and the parcel), which used to be
    // the job of the "sample data" note under it (removed, owner 2026-12-01).
    <div aria-hidden data-loops className="relative mx-auto mt-[68px] mb-[184px] w-full max-w-[1060px] text-start text-[13px] text-ink-700 min-[641px]:mt-20 min-[641px]:mb-[84px] min-[1081px]:mb-[124px]">
      {/* The phone covers only the dashboard's last 30 px (its padding): the end margin and the top bar's wider end padding keep the bell and the status pills clear of it. */}
      <div className={cn("flex overflow-hidden rounded-2xl border border-line bg-surface-muted shadow-soft min-[641px]:rounded-[20px]", hasPhone && "min-[641px]:me-[190px] min-[1081px]:me-[210px]")}>
        <DemoSidebar label={(key) => tm(`nav.${key}`)} storeName={tm("storeName")} storeUrl={tm("storeUrl")} />

        <div className="min-w-0 flex-1">
          <div className={cn("flex h-[50px] items-center gap-2 border-b border-line bg-surface px-3 min-[641px]:ps-4", hasPhone ? "min-[641px]:pe-12" : "min-[641px]:pe-4")}>
            <Menu className="size-[18px] shrink-0 text-ink-500 min-[641px]:hidden" />
            <b className="text-[14px] font-bold text-ink-900 min-[641px]:text-[15px]">{t("title")}</b>
            <span className="flex-1" />
            <span className="hidden h-[30px] w-[min(240px,32%)] items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 text-[11.5px] text-ink-400 min-[1081px]:flex">
              <Search className="size-3.5 shrink-0" />
              <span className="truncate">{tm("search")}</span>
            </span>
            <span className="flex h-[30px] items-center gap-1.5 rounded-full border border-line px-2.5 text-ink-500">
              <Wallet className="size-3.5" />
              <Bar className="h-2 w-10" />
            </span>
            <span className="relative grid size-[30px] place-items-center text-ink-500">
              <Bell className="size-4" />
              <i className="absolute end-1 top-1 size-2 rounded-full bg-amber-600" />
            </span>
            <span className="hidden size-[30px] place-items-center rounded-full bg-tint text-ink-brand min-[641px]:grid">
              <UserRound className="size-4" />
            </span>
          </div>

          {/* Under 641 px the phone stands in the space kept below the order list; from 641 px it covers the
              end padding, made as wide as the top bar's so the cards and statuses stay clear of it. */}
          <div className={cn("flex flex-col gap-3 p-3 min-[641px]:p-[18px]", hasPhone && "pb-[160px] min-[641px]:pe-12")}>
            <div className="flex flex-col gap-2">
              <b className="block text-[16px] font-bold text-ink-900 min-[641px]:text-xl">{t("greeting")}</b>
              <Bar className="h-2 w-40" />
            </div>
            <div className="grid grid-cols-2 gap-2 min-[641px]:gap-2.5 min-[861px]:grid-cols-4">
              {kpis.map(({ label, icon: Icon, wide }) => (
                <div key={label} className={cn("flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-3", wide && "hidden min-[861px]:flex")}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 text-[11.5px] leading-tight font-semibold text-ink-500">{label}</span>
                    <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-tint text-ink-brand">
                      <Icon className="size-3.5" />
                    </span>
                  </div>
                  <Bar className="h-3.5 w-3/5" />
                  <Bar className="h-2 w-2/5" />
                </div>
              ))}
            </div>
            <ul className="m-0 list-none overflow-hidden rounded-2xl border border-line bg-surface p-0">
              <li className="px-3.5 py-2.5 text-[14px] font-bold text-ink-900">{t("latest")}</li>
              {ROWS.map(({ width, badge }, i) => (
                <li key={i} className={cn("flex items-center gap-2.5 border-t border-line px-3.5 py-2.5", i === 0 && "bg-amber-50 dark:bg-amber-600/10")}>
                  <span className="size-6 shrink-0 rounded-lg bg-ink-900/[0.06] dark:bg-white/10" />
                  <span className="min-w-0 flex-1">
                    <Bar className={cn("h-2", width)} />
                  </span>
                  <Bar className="hidden h-2 w-12 min-[861px]:block" />
                  <span className={cn("block h-4 w-12 shrink-0 rounded-full", badge)} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* The store on a phone, over the end corner: a template's home page that scrolls itself. */}
      {hasPhone && (
        <div className="absolute -end-1 -bottom-[176px] z-[3] w-[160px] rounded-[28px] bg-[#0f1d21] p-1.5 shadow-stage min-[641px]:end-0 min-[641px]:-bottom-[70px] min-[641px]:w-[220px] min-[641px]:rounded-[36px] min-[641px]:p-2 min-[1081px]:-bottom-[112px] min-[1081px]:w-[240px] min-[1081px]:rounded-[40px] min-[1081px]:p-[9px]">
          <HeroPhoneScreen shots={phoneShots} className="aspect-[9/19] rounded-[22px] min-[641px]:rounded-[28px] min-[1081px]:rounded-[30px]" />
          <i className="absolute top-2.5 left-1/2 h-2 w-[30%] -translate-x-1/2 rounded-full bg-[#0f1d21] min-[641px]:top-3.5 min-[641px]:h-2.5 min-[1081px]:top-4 min-[1081px]:h-3" />
        </div>
      )}

      {/* The order's bag and parcel drift slowly, each at its own pace. From 641 px they sit off the free corners
          (opposite the notice and behind the phone's top); on phones, in the space beside the phone. Not directional, so not mirrored. */}
      <Floating
        src="/marketing/home/home-hero-bag.webp"
        className="start-[92px] -bottom-[150px] w-[66px] [animation-delay:300ms] min-[641px]:start-auto min-[641px]:end-7 min-[641px]:-top-14 min-[641px]:bottom-auto min-[641px]:w-[104px] min-[1081px]:-top-[68px] min-[1081px]:w-[128px]"
        float={{ "--float-run": "9s", "--float-delay": "-2s", "--float-x": "3px", "--float-y": "-7px", "--float-turn": "3deg" }}
      />
      <Floating
        src="/marketing/home/home-hero-parcel.webp"
        className="start-2 -bottom-[62px] w-[92px] [animation-delay:450ms] min-[641px]:-start-4 min-[641px]:-bottom-[76px] min-[641px]:w-[96px] min-[1081px]:-start-8 min-[1081px]:-bottom-[100px] min-[1081px]:w-[124px] min-[1281px]:-start-20"
        float={{ "--float-run": "12s", "--float-delay": "-7s", "--float-x": "-4px", "--float-y": "-5px", "--float-turn": "-2.5deg" }}
      />

      {/* The new order's notice, above the dashboard's start corner (clear of its title). */}
      <div className="absolute -top-[56px] start-2 z-[4] flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 py-2 shadow-raise min-[641px]:start-7">
        <span className="grid size-8 place-items-center rounded-xl bg-amber-100 text-amber-700">
          <ShoppingBag className="size-[18px]" />
        </span>
        <div className="flex flex-col gap-1.5">
          <b className="block text-[13.5px] text-ink-900">{t("newOrder")}</b>
          <Bar className="h-2 w-20" />
        </div>
      </div>
    </div>
  );
}
