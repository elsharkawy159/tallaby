import { Skeleton as Block } from "@workspace/ui/components/skeleton";
import {
  DetailSkeleton,
  FormSkeleton,
  OverviewSkeleton,
  TableSkeleton,
} from "@/app/(dashboard)/_components/skeletons/page-skeletons";
import { StatGrid } from "./stat-card";

const SKELETONS = {
  list: TableSkeleton,
  overview: OverviewSkeleton,
  detail: DetailSkeleton,
  form: FormSkeleton,
} as const;

/** The `<Suspense>` fallback under a page's title, by page pattern. */
export function PageSkeleton({ kind = "list" }: { kind?: keyof typeof SKELETONS }) {
  const Skeleton = SKELETONS[kind];
  return <Skeleton />;
}

/** The fallback of a `StatGrid`. */
export function StatGridSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <StatGrid>
      {Array.from({ length: cards }, (_, i) => (
        <Block key={i} className="h-28 w-full rounded-[14px]" />
      ))}
    </StatGrid>
  );
}
