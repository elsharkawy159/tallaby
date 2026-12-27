import type { Metadata } from "next";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { RoadmapPage } from "./roadmap.client";
import { getRoadmapItems, getRoadmapViewer } from "./roadmap.data";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("roadmap");
  return { title: t("metaTitle"), description: t("metaDescription") };
}

type SearchParams = { idea?: string | string[] };

/** The public roadmap. The shell is its frame; the viewer (signed in or not), the cards and votes stream in. */
export default function Roadmap({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<RoadmapSkeleton />}>
      <RoadmapContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RoadmapContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [locale, { viewer, sellerId }, params] = await Promise.all([getLocale(), getRoadmapViewer(), searchParams]);
  const items = await getRoadmapItems(sellerId, locale);
  const idea = typeof params.idea === "string" ? params.idea : null;
  const initialOpenId = idea && items.some((i) => i.id === idea) ? idea : null;

  return <RoadmapPage initialItems={items} viewer={viewer} initialOpenId={initialOpenId} />;
}

/** RoadmapPage's frame (seller-shell, the sticky 68px top bar) with placeholder columns. */
function RoadmapSkeleton() {
  return (
    <div className="seller-shell min-h-dvh overflow-x-clip bg-background!">
      <div className="h-[68px] border-b border-(--s-topbar-line) bg-(--s-topbar) max-[600px]:h-[60px]" />
      <div className="mx-auto flex max-w-[1360px] flex-col gap-5 p-7 max-[1020px]:px-4 max-[600px]:px-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-56 max-w-full" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid grid-cols-4 gap-3.5 max-[1020px]:grid-cols-2 max-[600px]:grid-cols-1">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-96 rounded-[24px]" />
          ))}
        </div>
      </div>
    </div>
  );
}
