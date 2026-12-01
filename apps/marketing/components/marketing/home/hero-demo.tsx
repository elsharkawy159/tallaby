import type { CSSProperties } from "react";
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
import { Money } from "@/components/marketing/pricing/visitor-prices.client";
import { Ltr, Num } from "@/components/marketing/site/layout-primitives";
import { getTemplateGallery } from "@/lib/marketing/templates.server";
import { HeroPhoneScreen } from "./hero-phone.client";
import { heroPhoneShots } from "./hero-phone.lib";
import { HERO_DEMO_WALLET_USD_CENTS } from "./home-demo.lib";

type Order = { product: string; when: string; total: number; status: "pending" | "shipped" | "delivered" };

/** Sample week (a still frame, the new order included): sales, orders and visits that agree with each other. */
const SALES = 49_820;
const ORDERS = 39;
const VISITS = 2940;
/** Each card's change against the previous period, in %. */
const DELTAS = { sales: 18, orders: 12, visits: 9, conversion: 3 };
/** The new order: one bag plus shipping. */
const PRODUCT_PRICE = 1450;
const SHIPPING = 50;
const BADGE = { pending: "bg-[#fff4dc] text-[#8a5a00]", shipped: "bg-[#e8f1fb] text-[#1d5fa8]", delivered: "bg-[#e5f6ea] text-[#15803d]" };

/**
 * The seller dashboard's sidebar (apps/dashboard sidebar.config.ts): the same top-level entries,
 * icons and section headings, in its order. `heading` starts a section.
 */
type NavRow = { key: string; icon?: LucideIcon; heading?: true; active?: true; count?: true };
const NAV: NavRow[] = [
  { key: "dashboard", icon: LayoutDashboard, active: true },
  { key: "sectionSell", heading: true },
  { key: "products", icon: Package },
  { key: "orders", icon: ShoppingBag, count: true },
  { key: "shipping", icon: Truck },
  { key: "wallet", icon: Wallet },
  { key: "sectionStore", heading: true },
  { key: "design", icon: Globe },
  { key: "marketing", icon: Megaphone },
  { key: "apps", icon: AppWindow },
  { key: "settings", icon: Settings },
];

const money = (n: number) => n.toLocaleString("en-US");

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
function DemoSidebar({ label, storeName, storeUrl, pending }: { label: (key: string) => string; storeName: string; storeUrl: string; pending: number }) {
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
      {NAV.map(({ key, icon: Icon, heading, active, count }) =>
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
            {count && pending > 0 && (
              <Num className="absolute -end-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-amber-600 text-[9.5px] font-bold text-teal-950 min-[1081px]:static min-[1081px]:h-[18px] min-[1081px]:w-auto min-[1081px]:min-w-[18px] min-[1081px]:px-1">
                {pending}
              </Num>
            )}
          </span>
        ),
      )}
    </div>
  );
}

/**
 * The hero's stage: the seller's dashboard, where an order has just landed,
 * and the store on a phone. The dashboard is a coded still of the real seller
 * dashboard (its sidebar, home greeting, stat cards and latest orders) with
 * sample data; the wallet shows in the visitor's currency like every
 * tallaby.com price (owner, 2026-11-10). The phone shows a real template that
 * scrolls itself, a different one on every load (owner, 2026-11-17; HeroPhoneScreen).
 */
export async function HeroDemo() {
  const locale = await getLocale();
  const [t, tm, gallery] = await Promise.all([getTranslations("home.demo.hero"), getTranslations("home.hero.mockup"), getTemplateGallery(locale)]);
  const phoneShots = heroPhoneShots(gallery);
  const hasPhone = phoneShots.length > 0;
  const egp = t("egp");
  const productName = (t.raw("products") as string[])[0] ?? "";
  const fresh: Order = { product: productName, when: "justNow", total: PRODUCT_PRICE + SHIPPING, status: "pending" };
  const orders = [fresh, ...(t.raw("orders") as Order[])].slice(0, 4);
  const pending = orders.filter((o) => o.status === "pending").length;
  const kpis = [
    { label: t("kpi.sales"), icon: Banknote, value: money(SALES), unit: egp, delta: DELTAS.sales },
    { label: t("kpi.orders"), icon: ShoppingBag, value: String(ORDERS), unit: t("kpi.ordersUnit"), delta: DELTAS.orders },
    { label: t("kpi.visits"), icon: Eye, value: money(VISITS), unit: t("kpi.visitsUnit"), delta: DELTAS.visits, wide: true },
    { label: t("kpi.conversion"), icon: Percent, value: ((ORDERS / VISITS) * 100).toFixed(1), unit: "%", delta: DELTAS.conversion, wide: true },
  ];

  return (
    // The bottom margin clears what hangs below the dashboard (the phone, the bag and the parcel), which used to be
    // the job of the "sample data" note under it (removed, owner 2026-12-01).
    <div aria-hidden className="relative mx-auto mt-[68px] mb-[184px] w-full max-w-[1060px] text-start text-[13px] text-ink-700 min-[641px]:mt-20 min-[641px]:mb-[84px] min-[1081px]:mb-[124px]">
      {/* The phone covers only the dashboard's last 30 px (its padding): the end margin and the top bar's wider end padding keep the bell, amounts and statuses clear of it. */}
      <div className={cn("flex overflow-hidden rounded-2xl border border-line bg-surface-muted shadow-soft min-[641px]:rounded-[20px]", hasPhone && "min-[641px]:me-[190px] min-[1081px]:me-[210px]")}>
        <DemoSidebar label={(key) => tm(`nav.${key}`)} storeName={tm("storeName")} storeUrl={tm("storeUrl")} pending={pending} />

        <div className="min-w-0 flex-1">
          <div className={cn("flex h-[50px] items-center gap-2 border-b border-line bg-surface px-3 min-[641px]:ps-4", hasPhone ? "min-[641px]:pe-12" : "min-[641px]:pe-4")}>
            <Menu className="size-[18px] shrink-0 text-ink-500 min-[641px]:hidden" />
            <b className="text-[14px] font-bold text-ink-900 min-[641px]:text-[15px]">{t("title")}</b>
            <span className="flex-1" />
            <span className="hidden h-[30px] w-[min(240px,32%)] items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 text-[11.5px] text-ink-400 min-[1081px]:flex">
              <Search className="size-3.5 shrink-0" />
              <span className="truncate">{tm("search")}</span>
            </span>
            <span className="flex h-[30px] items-center gap-1.5 rounded-full border border-line px-2.5 text-[11.5px] whitespace-nowrap text-ink-500">
              <Wallet className="size-3.5" />
              <span className="hidden min-[861px]:inline">{t("walletLabel")}</span>
              <b className="text-[12px] text-ink-900"><Money cents={HERO_DEMO_WALLET_USD_CENTS} /></b>
            </span>
            <span className="relative grid size-[30px] place-items-center text-ink-500">
              <Bell className="size-4" />
              <i className="absolute -end-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-amber-600 font-latin text-[9px] font-bold text-teal-900 not-italic">1</i>
            </span>
            <span className="hidden size-[30px] place-items-center rounded-full bg-tint text-ink-brand min-[641px]:grid">
              <UserRound className="size-4" />
            </span>
          </div>

          {/* Under 641 px the phone stands in the space kept below the order list; from 641 px it covers the
              end padding, made as wide as the top bar's so the cards and statuses stay clear of it. */}
          <div className={cn("flex flex-col gap-3 p-3 min-[641px]:p-[18px]", hasPhone && "pb-[160px] min-[641px]:pe-12")}>
            <div>
              <b className="block text-[16px] font-bold text-ink-900 min-[641px]:text-xl">{t("greeting")}</b>
              <small className="text-xs text-ink-500">{t("newOrders", { count: pending })}</small>
            </div>
            <div className="grid grid-cols-2 gap-2 min-[641px]:gap-2.5 min-[861px]:grid-cols-4">
              {kpis.map(({ label, icon: Icon, value, unit, delta, wide }) => (
                <div key={label} className={cn("flex flex-col gap-1 rounded-2xl border border-line bg-surface p-3", wide && "hidden min-[861px]:flex")}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 text-[11.5px] leading-tight font-semibold text-ink-500">{label}</span>
                    <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-tint text-ink-brand">
                      <Icon className="size-3.5" />
                    </span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-1">
                    <Num className="text-[18px] font-bold text-ink-900 min-[641px]:text-[21px]">{value}</Num>
                    <span className="text-[11px] text-ink-400">{unit}</span>
                  </div>
                  {/* The change against the previous period, as the real card's delta. */}
                  <Num className="self-start rounded-full bg-[#e5f6ea] px-1.5 py-px text-[10.5px] font-semibold text-[#15803d] dark:bg-[#15803d]/20 dark:text-[#4ade80]">
                    <Ltr>+{delta}%</Ltr>
                  </Num>
                </div>
              ))}
            </div>
            <ul className="m-0 list-none overflow-hidden rounded-2xl border border-line bg-surface p-0">
              <li className="px-3.5 py-2.5 text-[14px] font-bold text-ink-900">{t("latest")}</li>
              {orders.map((o, i) => (
                <li key={i} className={cn("flex items-center gap-2.5 border-t border-line px-3.5 py-2 text-xs", i === 0 && "bg-amber-50 dark:bg-amber-600/10")}>
                  <span className="min-w-0 flex-1 truncate">{o.product}</span>
                  <span className="hidden text-ink-400 min-[861px]:block">{t(`when.${o.when}`)}</span>
                  <span className="font-semibold whitespace-nowrap">
                    <Num>{money(o.total)}</Num> {egp}
                  </span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap", BADGE[o.status])}>{t(`status.${o.status}`)}</span>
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
        <div>
          <b className="block text-[13.5px] text-ink-900">{t("newOrder")}</b>
          <small className="text-xs text-ink-400">
            {fresh.product} · <Num>{money(fresh.total)}</Num> {egp}
          </small>
        </div>
      </div>
    </div>
  );
}
