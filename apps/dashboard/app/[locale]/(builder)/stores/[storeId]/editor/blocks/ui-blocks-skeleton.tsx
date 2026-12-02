import { Skeleton } from "@workspace/ui/components/skeleton";

/** UI Blocks while the store's website loads: the top bar, the lists and the preview. */
export function UiBlocksSkeleton() {
  return (
    <div className="seller-shell flex h-dvh flex-col overflow-hidden bg-(--s-surface)!">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-(--s-line) px-3">
        <Skeleton className="size-9 rounded-xl" />
        <Skeleton className="h-9 w-72 rounded-xl max-md:w-28" />
        <div className="ms-auto flex gap-1.5">
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex w-[400px] shrink-0 flex-col gap-2.5 border-e border-(--s-line) p-4 max-xl:w-[360px] max-lg:w-[330px] max-md:w-full max-md:border-e-0">
          <Skeleton className="mb-1 h-4 w-32 rounded-full" />
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-[58px] rounded-[14px]" />
          ))}
          <Skeleton className="mt-5 mb-1 h-4 w-28 rounded-full" />
          {[0, 1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-[58px] rounded-[14px]" />
          ))}
        </div>
        <div className="flex-1 p-4 max-md:hidden">
          <Skeleton className="h-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
