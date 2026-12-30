import { Skeleton } from "@workspace/ui/components/skeleton";
import { Card } from "./layout";

/** Stands in for a page's cards while they load. `label` says what is coming. */
export function LoadingCards({ label, cards = 2 }: { label: string; cards?: number }) {
  return (
    <div role="status" className="flex flex-col gap-(--s-gap-page)">
      <p className="text-[13px] text-(--s-subtle)">{label}</p>
      {Array.from({ length: cards }, (_, card) => (
        <Card key={card} aria-hidden className="flex flex-col gap-4 p-(--s-pad-card) max-[600px]:p-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-(--s-h-field) w-full" />
          <Skeleton className="h-(--s-h-field) w-2/3" />
        </Card>
      ))}
    </div>
  );
}
