import { Skeleton } from "@workspace/ui/components/skeleton";

/** The product form while it loads: its header bar and first cards. */
export default function Loading() {
  return (
    <div>
      <div className="border-b border-(--s-line)">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-4 px-7 py-3.5 max-[1020px]:px-4 max-[600px]:px-3">
          <Skeleton className="h-8 w-44 rounded-full" />
          <Skeleton className="h-10 w-40 rounded-full" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-7 pt-6 max-[1020px]:px-4 max-[600px]:px-3 max-[600px]:pt-3">
        <Skeleton className="h-36 rounded-[24px]" />
        <Skeleton className="h-[560px] rounded-[24px]" />
        <Skeleton className="h-40 rounded-[24px]" />
      </div>
    </div>
  );
}
