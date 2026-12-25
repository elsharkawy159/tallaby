import { Skeleton } from "@workspace/ui/components/skeleton";
import { AdminPage, StatGridSkeleton } from "@/components/admin-ui";

export function ProductDetailSkeleton() {
  return (
    <AdminPage
      header={
        <div className="space-y-4">
          <Skeleton className="h-5 w-24" />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Skeleton className="h-14 w-80 max-w-full" />
            <Skeleton className="h-9 w-48" />
          </div>
        </div>
      }
      tabs={<Skeleton className="h-10 w-full max-w-md" />}
    >
      <StatGridSkeleton />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-96 w-full rounded-[14px]" />
        <Skeleton className="h-96 w-full rounded-[14px]" />
      </div>
    </AdminPage>
  );
}
