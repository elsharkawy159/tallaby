import {
  DetailSkeleton,
  FormSkeleton,
  OverviewSkeleton,
  TableSkeleton,
} from "@/app/(dashboard)/_components/skeletons/page-skeletons";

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
