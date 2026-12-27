import { Skeleton } from "@workspace/ui/components/skeleton";
import { KpiGrid, PageContainer, SellerCard } from "@/components/seller-ui";
import { cn } from "@/lib/utils";

/* Placeholders shaped like each home section, so streaming in causes no layout shift. */

export function HomeHeaderSkeleton() {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 max-[720px]:items-stretch">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex flex-wrap items-center gap-2 max-[720px]:w-full">
        <Skeleton className="h-(--s-h-control) w-36 rounded-full max-[720px]:flex-1" />
        <Skeleton className="h-(--s-h-control) w-36 rounded-full max-[720px]:flex-1" />
        <Skeleton className="h-(--s-h-control) w-32 rounded-full max-[720px]:w-full" />
      </div>
    </div>
  );
}

export function KpiCardsSkeleton({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <SellerCard key={i} className="flex flex-col gap-2 px-5 pb-4 pt-[18px] max-[480px]:p-3.5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="size-9 rounded-xl" />
      </div>
      <Skeleton className="h-8 w-24" />
      <Skeleton className="h-[22px] w-32 max-w-full" />
    </SellerCard>
  ));
}

export function KpisSkeleton() {
  return (
    <KpiGrid>
      <KpiCardsSkeleton count={4} />
    </KpiGrid>
  );
}

export function CardHeaderSkeleton() {
  return (
    <div className="space-y-1.5 px-(--s-pad-card) pt-5 max-[600px]:px-4 max-[600px]:pt-4">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-3 w-24" />
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <SellerCard>
      <CardHeaderSkeleton />
      <div className="flex gap-[18px] px-(--s-pad-card) pt-3.5 max-[600px]:px-4">
        <Skeleton className="h-(--s-h-md) w-28" />
        <Skeleton className="h-(--s-h-md) w-20" />
      </div>
      <div className="px-(--s-pad-card) pb-[18px] pt-2 max-[600px]:px-4">
        <Skeleton className="h-[230px] w-full rounded-2xl" />
      </div>
    </SellerCard>
  );
}

export function ListCardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <SellerCard>
      <CardHeaderSkeleton />
      <div className="flex flex-col gap-4 px-(--s-pad-card) pb-5 pt-4 max-[600px]:px-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
            </div>
            <Skeleton className="h-5 w-8" />
          </div>
        ))}
      </div>
    </SellerCard>
  );
}

export function TableCardSkeleton() {
  return (
    <SellerCard className="overflow-hidden">
      <CardHeaderSkeleton />
      <div className="mt-3.5 border-t border-(--s-line-soft)">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-(--s-line-soft) px-(--s-pad-card) py-3.5 last:border-b-0 max-[600px]:px-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="size-[30px] rounded-full" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        ))}
      </div>
    </SellerCard>
  );
}

/** A StatStrip of five: the first item is wider where the five don't share one row, so no cell is left empty. */
export const FIVE_ITEM_STRIP =
  "grid-cols-5 max-[1440px]:grid-cols-3 max-[1440px]:[&>*:first-child]:col-span-2 max-[480px]:[&>*:first-child]:col-span-1";

export function MetricsSkeleton({ items = 4 }: { items?: 4 | 5 }) {
  return (
    <SellerCard
      className={cn(
        "grid grid-cols-4 gap-px overflow-hidden bg-(--s-line-soft) max-[1180px]:grid-cols-2 max-[480px]:grid-cols-1",
        items === 5 && FIVE_ITEM_STRIP,
      )}
    >
      {Array.from({ length: items }, (_, i) => (
        <div key={i} className="flex items-center gap-3 bg-(--s-surface) px-5 py-3.5">
          <Skeleton className="size-9 rounded-xl" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-16" />
          </div>
        </div>
      ))}
    </SellerCard>
  );
}

/** Whole-page fallback for `loading.tsx`. */
export function HomeSkeleton() {
  return (
    <HomeLayout
      header={<HomeHeaderSkeleton />}
      kpis={<KpisSkeleton />}
      metrics={<MetricsSkeleton items={5} />}
      activity={<MetricsSkeleton />}
      chart={<ChartSkeleton />}
      trends={<ChartSkeleton />}
      journey={<ListCardSkeleton rows={3} />}
      attention={<ListCardSkeleton />}
      topProducts={<ListCardSkeleton />}
      sources={<ListCardSkeleton />}
      orders={<TableCardSkeleton />}
    />
  );
}

/** Stretches cards to their row's height; some are wrapped in a range-pending div. */
const STRETCH = "[&>*]:min-w-0 [&>section]:h-full [&>div>section]:h-full";

/**
 * The home of a seller who isn't activated (ROADMAP.md F-68): no sales cards, so no
 * empty rows either. What doesn't follow from orders moves up.
 */
export function HomeLockedLayout(slots: {
  header: React.ReactNode;
  setup: React.ReactNode;
  metrics: React.ReactNode;
  attention: React.ReactNode;
  sources: React.ReactNode;
  questions: React.ReactNode;
  affiliate?: React.ReactNode;
  community: React.ReactNode;
}) {
  return (
    <PageContainer>
      <div className="sui-rise">{slots.header}</div>
      {slots.setup}
      <div className="sui-rise [animation-delay:.1s]">{slots.metrics}</div>
      <div className={`sui-rise grid grid-cols-2 gap-3.5 [animation-delay:.14s] max-[1020px]:grid-cols-1 ${STRETCH}`}>
        {slots.attention}
        {slots.sources}
      </div>
      {slots.affiliate}
      {slots.questions}
      <div className="sui-rise [animation-delay:.18s]">{slots.community}</div>
    </PageContainer>
  );
}

/**
 * No real order yet (F-145a, D4): no empty metric or count blocks, only the setup, one "first order"
 * card and the cards that aren't numbers. Their queries never run.
 */
export function HomeFirstOrderLayout(slots: {
  header: React.ReactNode;
  setup: React.ReactNode;
  firstOrder: React.ReactNode;
  questions: React.ReactNode;
  affiliate?: React.ReactNode;
  community: React.ReactNode;
}) {
  return (
    <PageContainer>
      <div className="sui-rise">{slots.header}</div>
      {slots.setup}
      <div className="sui-rise [animation-delay:.1s]">{slots.firstOrder}</div>
      {slots.affiliate}
      {slots.questions}
      <div className="sui-rise [animation-delay:.14s]">{slots.community}</div>
    </PageContainer>
  );
}

/**
 * Every store offline: the trial's days ended with no top-up (docs/seller-top-up-rules.md §4).
 * Only the reason and the top-up; no metric or list section, so none of their queries run.
 */
export function HomeOfflineLayout(slots: { header: React.ReactNode; offline: React.ReactNode }) {
  return (
    <PageContainer>
      <div className="sui-rise">{slots.header}</div>
      <div className="sui-rise [animation-delay:.06s]">{slots.offline}</div>
    </PageContainer>
  );
}

/** Grid shared by the page and its skeleton (Seller Home v3). */
export function HomeLayout(slots: {
  header: React.ReactNode;
  setup?: React.ReactNode;
  kpis: React.ReactNode;
  metrics: React.ReactNode;
  activity: React.ReactNode;
  chart: React.ReactNode;
  trends: React.ReactNode;
  journey: React.ReactNode;
  attention: React.ReactNode;
  topProducts: React.ReactNode;
  sources: React.ReactNode;
  orders: React.ReactNode;
  questions?: React.ReactNode;
  affiliate?: React.ReactNode;
  community?: React.ReactNode;
}) {
  return (
    <PageContainer>
      <div className="sui-rise">{slots.header}</div>
      {slots.setup}
      <div className="sui-rise [animation-delay:.1s]">{slots.kpis}</div>
      <div className="sui-rise [animation-delay:.14s]">{slots.metrics}</div>
      <div className="sui-rise [animation-delay:.16s]">{slots.activity}</div>
      <div className={`sui-rise grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-3.5 [animation-delay:.18s] max-[1180px]:grid-cols-1 ${STRETCH}`}>
        {slots.chart}
        {slots.attention}
      </div>
      <div className="sui-rise [animation-delay:.2s]">{slots.trends}</div>
      {slots.affiliate}
      <div
        className={`sui-rise grid grid-cols-3 gap-3.5 [animation-delay:.22s] max-[1180px]:grid-cols-2 max-[1180px]:[&>:last-child]:col-span-full max-[720px]:grid-cols-1 ${STRETCH}`}
      >
        {slots.journey}
        {slots.topProducts}
        {slots.sources}
      </div>
      <div className="sui-rise [animation-delay:.26s]">{slots.orders}</div>
      {slots.questions}
      {slots.community && <div className="sui-rise [animation-delay:.3s]">{slots.community}</div>}
    </PageContainer>
  );
}
