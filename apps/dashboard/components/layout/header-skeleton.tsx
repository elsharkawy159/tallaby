import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@/lib/utils";
import { HEADER_ROUND_SKELETON } from "./header-button.lib";

/**
 * The top bar's place while HeaderData streams in (the (main) layout's static
 * shell): the same box and heights as DashboardHeader (60px on desktop and up
 * to 600px, else 68px), so the page below never moves. No text.
 */
export function HeaderSkeleton() {
  return (
    <div
      aria-hidden
      className="z-30 flex h-[68px] items-center gap-2.5 px-7 max-[1020px]:px-4 max-[600px]:h-[60px] max-[600px]:gap-1.5 max-[600px]:px-2.5 min-[1021px]:h-[60px] print:hidden"
    >
      {/* Menu button (drawer widths only), round like the bell. */}
      <Skeleton className={cn(HEADER_ROUND_SKELETON, "shrink-0 min-[1021px]:hidden")} />
      <div className="mx-auto flex min-w-0 flex-[1_1_0] justify-center max-[720px]:justify-start" />
      {/* Bell, then the tools hidden on phones. */}
      <div className="flex shrink-0 items-center gap-1">
        {/* Bell: round up to 1020px, plain on desktop. */}
        <Skeleton className={HEADER_ROUND_SKELETON} />
        <div className="flex items-center gap-1 max-[600px]:hidden">
          <Skeleton className="size-9 rounded-[11px]" />
          <Skeleton className="size-9 rounded-[11px]" />
        </div>
      </div>
    </div>
  );
}
