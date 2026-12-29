import type { ComponentProps } from "react";
import { cn } from "@workspace/ui/lib/utils";

/**
 * The scrolling part of an editor panel. `relative` matters: a screen-reader
 * label (`sr-only`) is absolutely positioned, so in a scroller that isn't
 * positioned it hangs from the editor's main row instead, below the fold, and
 * the whole editor page grows and scrolls.
 */
export function PanelScroll({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("relative min-h-0 flex-1 overflow-y-auto", className)} {...props} />;
}
