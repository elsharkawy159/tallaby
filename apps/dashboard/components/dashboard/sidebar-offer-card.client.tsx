"use client";

import { Gem, Wallet, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { CollapsedTip } from "./collapsed-tip.client";
import type { SidebarOffer } from "./sidebar-offer.lib";

/* The sidebar is dark in both themes, so each card has one look. Amber = top up, teal = the plans:
   two colours, so a seller notices when the card changes (owner, 2026-12-30). */
const LOOK = {
  topUp: {
    icon: Wallet,
    href: "/wallet/top-up",
    card: "text-(--tallaby-teal-900) ring-white/25 [background:linear-gradient(145deg,#ffd27a_0%,#fdad28_55%,#ec9c17_100%)] hover:shadow-[0_12px_32px_-10px_rgb(253_173_40/0.7)]",
    glow: "bg-[radial-gradient(circle,rgb(255_255_255/0.5),transparent_66%)]",
    tile: "bg-(--tallaby-teal-900)/10 ring-(--tallaby-teal-900)/15",
    line: "font-semibold",
    cta: "bg-(--tallaby-teal-900) text-white",
  },
  upgrade: {
    icon: Gem,
    href: "/settings/plan",
    card: "text-white ring-white/12 [background:linear-gradient(145deg,#2a8ea3_0%,#145163_45%,#0b2f39_100%)] hover:shadow-[0_12px_32px_-10px_rgb(42_142_163/0.75)]",
    glow: "bg-[radial-gradient(circle,rgb(134_230_214/0.42),transparent_66%)]",
    tile: "bg-white/14 ring-white/25",
    line: "text-white/78",
    cta: "bg-white text-(--tallaby-teal-900)",
  },
} as const;

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-(--s-frame)";

/**
 * The card at the bottom of the sidebar (sidebar-offer.lib.ts says which). The plans card has an X
 * that hides it for 2 weeks; the collapsed tile has no room for one.
 */
export function SidebarOfferCard({
  offer,
  isCollapsed,
  onHideUpgrade,
}: {
  offer: SidebarOffer;
  isCollapsed: boolean;
  onHideUpgrade: () => void;
}) {
  const t = useTranslations("nav");
  const look = LOOK[offer.kind];
  const Icon = look.icon;
  const topUp = offer.kind === "topUp";
  const title = topUp ? t("topUpTitle", { orders: offer.orders }) : t("upgradeTitle");
  const trial = topUp ? (offer.daysLeft > 0 ? t("topUpTrial", { days: offer.daysLeft }) : t("topUpTrialOver")) : null;

  if (isCollapsed) {
    const label = trial ? `${title} · ${trial}` : title;
    return (
      <CollapsedTip label={label}>
        <Link
          href={look.href}
          aria-label={label}
          className={cn("mx-auto grid size-11 place-items-center rounded-[13px] ring-1 transition-shadow duration-200", look.card, FOCUS)}
        >
          <Icon aria-hidden className="size-[18px]" />
        </Link>
      </CollapsedTip>
    );
  }

  return (
    <div className="relative">
      <Link
        href={look.href}
        className={cn(
          "group relative block overflow-hidden rounded-2xl p-2.5 no-underline ring-1 transition-shadow duration-200",
          look.card,
          FOCUS,
        )}
      >
        {/* A soft light in the top corner and a faint sheen along the top edge. */}
        <span aria-hidden className={cn("pointer-events-none absolute -end-10 -top-12 size-28 rounded-full", look.glow)} />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-4 top-0 h-px bg-linear-to-r from-transparent via-white/45 to-transparent"
        />
        {/* pe-6 keeps the title clear of the X. */}
        <span className={cn("relative flex items-center gap-2", !topUp && "pe-6")}>
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-[9px] ring-1", look.tile)}>
            <Icon aria-hidden className="size-3.5" />
          </span>
          <span className="min-w-0">
            <span className="block text-[12.5px] font-bold leading-snug">{title}</span>
            <span className={cn("block text-[11px] leading-snug", look.line)}>{trial ?? t("upgradeLine")}</span>
          </span>
        </span>
        <span
          className={cn(
            "relative mt-2 flex h-7 items-center justify-center rounded-full text-[12px] font-bold shadow-[0_2px_8px_rgb(0_0_0/0.18)] transition-transform duration-200 motion-safe:group-hover:-translate-y-px",
            look.cta,
          )}
        >
          {topUp ? t("topUpCta") : t("upgradeCta")}
        </span>
      </Link>
      {/* Beside the link, not inside it (no button in a link); it sits over the card's top corner. */}
      {!topUp && (
        <button
          type="button"
          onClick={onHideUpgrade}
          aria-label={t("upgradeHide")}
          title={t("upgradeHide")}
          className={cn(
            "absolute end-1 top-1 grid size-7 cursor-pointer place-items-center rounded-full text-white/70 transition-colors duration-150 hover:bg-white/15 hover:text-white",
            FOCUS,
          )}
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
