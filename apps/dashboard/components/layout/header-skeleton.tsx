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
      className="z-30 flex h-[68px] items-center gap-2.5 px-(--s-pad-page) max-[1020px]:px-4 max-[600px]:h-[60px] max-[600px]:gap-1.5 max-[600px]:px-2.5 min-[1021px]:grid min-[1021px]:h-(--s-h-topbar) min-[1021px]:grid-cols-[1fr_minmax(0,440px)_1fr] print:hidden"
    >
      {/* Menu button (drawer widths only), round like the bell. */}
      <Skeleton className={cn(HEADER_ROUND_SKELETON, "shrink-0 min-[1021px]:hidden")} />
      {/* Search, in the middle on desktop. */}
      <Skeleton className="col-start-2 hidden h-(--s-h-md) w-full rounded-full min-[1021px]:block" />
      <div className="col-start-3 ms-auto flex shrink-0 items-center gap-1.5 min-[1021px]:gap-2">
        {/* Bell: round up to 1020px, plain on desktop. */}
        <Skeleton className={HEADER_ROUND_SKELETON} />
        {/* Account menu: the logo, with the store name beside it on desktop. */}
        <Skeleton className="size-10 rounded-full max-[600px]:size-9 min-[1021px]:h-(--s-h-md) min-[1021px]:w-40" />
      </div>
    </div>
  );
}
