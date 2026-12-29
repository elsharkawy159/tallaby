"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  BadgePercent,
  BellRing,
  Boxes,
  Gift,
  Layers,
  PackagePlus,
  QrCode,
  Ruler,
  ShieldCheck,
  SlidersHorizontal,
  Timer,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { EmptyState, IconTile, PageTabs, SellerButton, SellerCard, Toggle } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
// Types only: the lib reads the whole app registry, which must stay out of the browser.
import type { MarketingToolCard, MarketingToolKey, SwitchableTool } from "./marketing-tools.lib";
import { setMarketingTool } from "./marketing-tools.server";

const ICONS: Record<MarketingToolKey, LucideIcon> = {
  crossSell: PackagePlus,
  downsell: Gift,
  bundles: Boxes,
  quantityOffers: Layers,
  automaticDiscounts: BadgePercent,
  freeDelivery: Truck,
  salesPopup: BellRing,
  countdownBar: Timer,
  trustBadges: ShieldCheck,
  sizeChart: Ruler,
  qrCodes: QrCode,
};

type Filter = "all" | "on" | "off";

/** The tools as cards, each with its switch and its settings, filtered by what is on. */
export function MarketingTools({ storeId, tools, readOnly }: { storeId: string; tools: MarketingToolCard[]; readOnly: boolean }) {
  const t = useTranslations("marketingTools");
  const [filter, setFilter] = useState<Filter>("all");
  const [on, setOn] = useState<Partial<Record<MarketingToolKey, boolean | null>>>(() => Object.fromEntries(tools.map((tool) => [tool.key, tool.on])));

  const isShown = (tool: MarketingToolCard, by: Filter) => by === "all" || on[tool.key] === (by === "on");
  const shown = tools.filter((tool) => isShown(tool, filter));

  return (
    <div className="flex flex-col gap-4">
      <PageTabs
        sticky={false}
        className="self-start max-[720px]:self-stretch"
        label={t("filter.label")}
        value={filter}
        onChange={(key) => setFilter(key as Filter)}
        tabs={(["all", "on", "off"] as const).map((key) => ({
          key,
          label: (
            <>
              {t(`filter.${key}`)}
              <span className="font-montserrat text-[11px]">{tools.filter((tool) => isShown(tool, key)).length}</span>
            </>
          ),
        }))}
      />
      {shown.length === 0 ? (
        <SellerCard>
          <EmptyState icon={SlidersHorizontal} title={t(filter === "on" ? "empty.on" : "empty.off")} />
        </SellerCard>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-3">
          {shown.map((tool) => (
            <ToolCard
              key={tool.key}
              storeId={storeId}
              tool={tool}
              on={on[tool.key] ?? null}
              readOnly={readOnly}
              onChange={(next) => setOn((current) => ({ ...current, [tool.key]: next }))}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ToolCard({
  storeId,
  tool: { key, href, switchable },
  on,
  readOnly,
  onChange,
}: {
  storeId: string;
  tool: MarketingToolCard;
  on: boolean | null;
  readOnly: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useTranslations("marketingTools");
  const [pending, startTransition] = useTransition();
  const name = t(`tools.${key}.name`);

  const change = (next: boolean) => {
    startTransition(async () => {
      // Only a card with a switch gets here, and the action checks the key again.
      const result = await setMarketingTool(storeId, key as SwitchableTool, next);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      // Moved only once saved, so a card never jumps between the On and Off tabs and back.
      onChange(next);
      toast.success(t(next ? "turnedOn" : "turnedOff", { name }));
    });
  };

  return (
    <SellerCard className={cn("flex flex-col gap-3 p-(--s-pad-card) max-[600px]:p-4", on && "border-(--s-primary)")}>
      <div className="flex items-center justify-between gap-3">
        <IconTile icon={ICONS[key]} tone={on ? "primary" : "neutral"} />
        {switchable && <Toggle aria-label={name} checked={on === true} disabled={readOnly || pending} onCheckedChange={change} />}
      </div>
      <div className="flex-1">
        <h2 className="text-(length:--s-fs-card) font-bold leading-normal text-(--s-ink)">{name}</h2>
        <p className="mt-0.5 text-pretty text-[13px] leading-[1.7] text-(--s-muted)">{t(`tools.${key}.description`)}</p>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-(--s-line-soft) pt-3">
        <span className={cn("text-[12.5px] font-semibold", on ? "text-success" : "text-(--s-subtle)")}>
          {on === null ? t(`tools.${key as "bundles" | "qrCodes"}.state`) : t(on ? "on" : "off")}
        </span>
        <SellerButton asChild size="sm" variant="outline">
          <Link href={href} aria-label={t(switchable || on !== null ? "settingsOf" : "openOf", { name })}>
            {t(switchable || on !== null ? "settings" : "open")}
          </Link>
        </SellerButton>
      </div>
    </SellerCard>
  );
}
