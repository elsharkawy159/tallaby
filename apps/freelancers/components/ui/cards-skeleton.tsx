import { Skeleton } from "@workspace/ui/components/skeleton";
import { Card } from "./layout";

/** Stands in for a page's cards while their data loads. */
export function CardsSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-(--s-gap-page)">
      {Array.from({ length: cards }, (_, card) => (
        <Card key={card} className="flex flex-col gap-4 p-(--s-pad-card) max-[600px]:p-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-(--s-h-field) w-full" />
          <Skeleton className="h-(--s-h-field) w-2/3" />
        </Card>
      ))}
    </div>
  );
}
