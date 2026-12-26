import { Skeleton } from "@workspace/ui/components/skeleton";

/** The product form while it streams: its header bar, first cards and, on desktop, the side column. */
export function AddProductSkeleton() {
  return (
    <div>
      <div className="border-b border-(--s-line)">
        <div className="mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 px-7 py-3.5 max-[1020px]:px-4 max-[600px]:px-3">
          <Skeleton className="h-8 w-44 rounded-full" />
          <Skeleton className="h-(--s-h-md) w-40 rounded-full" />
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-[1320px] items-start gap-4 px-7 pt-6 max-[1020px]:px-4 max-[600px]:px-3 max-[600px]:pt-3 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-5">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-36 rounded-(--s-r-card)" />
          <Skeleton className="h-[560px] rounded-(--s-r-card)" />
          <Skeleton className="h-40 rounded-(--s-r-card)" />
        </div>
        <div className="hidden flex-col gap-4 xl:flex">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[86px] rounded-(--s-r-card)" />
          ))}
        </div>
      </div>
    </div>
  );
}
