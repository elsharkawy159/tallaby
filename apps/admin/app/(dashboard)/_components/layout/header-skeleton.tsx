import { Skeleton } from "@workspace/ui/components/skeleton";

/** Same box as <Header> (h-16, bottom border), so nothing shifts when it streams in. */
export function HeaderSkeleton() {
  return (
    <header className="border-b border-border bg-background">
      <div className="flex h-16 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
        <Skeleton className="h-9 w-full max-w-md" />
        <div className="flex shrink-0 items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
      </div>
    </header>
  );
}
