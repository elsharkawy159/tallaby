"use client";

import { useLocale } from "next-intl";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";

/** A label beside a collapsed sidebar item (`[data-tip]` in the design). Radix, so the nav can still scroll. */
export function CollapsedTip({
  label,
  children,
}: {
  label: string;
  children: React.ReactElement;
}) {
  const rtl = useLocale().startsWith("ar");
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={rtl ? "left" : "right"}
        sideOffset={12}
        className="rounded-[9px] bg-(--tallaby-teal-900) px-2.5 py-[5px] text-xs font-semibold text-white"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
