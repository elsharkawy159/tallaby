import { Skeleton } from "@workspace/ui/components/skeleton";

/** The Code Editor while the store's files load: the top bar, the file list, the editor and the preview. */
export function CodeEditorSkeleton() {
  return (
    <div className="seller-shell flex h-dvh flex-col overflow-hidden bg-(--s-surface)!">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-(--s-line) px-3">
        <Skeleton className="size-9 rounded-xl" />
        <Skeleton className="h-9 w-72 rounded-xl max-md:w-28" />
        <div className="ms-auto flex gap-1.5">
          <Skeleton className="h-9 w-20 rounded-full max-md:hidden" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex w-[264px] shrink-0 flex-col gap-3 border-e border-(--s-line) p-4 max-lg:hidden">
          {[60, 80, 70, 75, 50, 85, 65].map((width, index) => (
            <Skeleton key={index} className="h-4 rounded-full" style={{ width: `${width}%` }} />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
          {[45, 70, 60, 30, 80, 55].map((width, index) => (
            <Skeleton key={index} className="h-4 rounded-full" style={{ width: `${width}%` }} />
          ))}
        </div>
        <div className="w-[38%] p-4 max-lg:hidden">
          <Skeleton className="h-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
