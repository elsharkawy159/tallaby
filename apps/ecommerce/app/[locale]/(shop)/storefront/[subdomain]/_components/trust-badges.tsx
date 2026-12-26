import { BadgeCheck, Banknote, Gift, Headset, Lock, RotateCcw, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import { trustBadgeText, type TrustBadge, type TrustBadgeIcon } from "@workspace/lib/stores/trust-badges";

const ICONS: Record<TrustBadgeIcon, LucideIcon> = {
  cash: Banknote,
  truck: Truck,
  return: RotateCcw,
  shield: ShieldCheck,
  lock: Lock,
  support: Headset,
  gift: Gift,
  quality: BadgeCheck,
};

/** Apps › Trust badges (F-124j): the seller's own short promises under the buy buttons, in the store's colours. */
export function TrustBadges({ items, locale }: { items: readonly TrustBadge[]; locale: string }) {
  if (items.length === 0) return null;
  return (
    <ul data-trust-badges="" className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-(--sf-line) pt-5 text-(--sf-ink)">
      {items.map((badge, index) => {
        const Icon = ICONS[badge.icon];
        return (
          <li key={index} className="flex min-w-0 items-center gap-2.5 text-[13.5px] leading-snug font-semibold">
            <Icon aria-hidden className="size-5 shrink-0 text-(--sf-brand)" strokeWidth={1.75} />
            <span className="min-w-0 text-balance break-words">{trustBadgeText(badge, locale)}</span>
          </li>
        );
      })}
    </ul>
  );
}
