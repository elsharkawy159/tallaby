import { Skeleton } from "@workspace/ui/components/skeleton";

/* What the Freelancers pages show while their data loads, in the same places. */

function CardsSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-3.5 max-[1100px]:grid-cols-2 max-[600px]:grid-cols-1">
      {[1, 2, 3, 4, 5, 6].map((card) => (
        <Skeleton key={card} className="aspect-[4/4.4] rounded-(--s-r-card) max-[600px]:aspect-[4/3.6]" />
      ))}
    </div>
  );
}

export const HiringSkeleton = () => <Skeleton className="h-[150px] w-full rounded-(--s-r-card) max-[600px]:h-[300px]" />;

export function FreelancersSkeleton() {
  return (
    <>
      <Skeleton className="h-14 w-full max-w-md rounded-(--s-r-row)" />
      <HiringSkeleton />
      <Skeleton className="h-(--s-h-control) w-full rounded-full" />
      <CardsSkeleton />
    </>
  );
}

export function DetailSkeleton() {
  return (
    <>
      <Skeleton className="h-14 w-full max-w-md rounded-(--s-r-row)" />
      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-3.5 max-[1020px]:grid-cols-1">
        <Skeleton className="aspect-[16/10] rounded-(--s-r-card)" />
        <Skeleton className="h-64 rounded-(--s-r-card)" />
      </div>
    </>
  );
}
