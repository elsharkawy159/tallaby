import type { Metadata } from "next";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { redirect } from "@/i18n/navigation";
import { PageContainer } from "@/components/seller-ui";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { ListCardSkeleton } from "../_components/home.skeletons";
import { MediaBuyersSection } from "./media-buyers.data";

export const instant = true;

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mediaBuyers");
  return { title: t("metaTitle") };
}

/** Media Buyers ("ميديا بايرز", route /media-buyers): approved ad buyers a seller can contact (ROADMAP.md F-151). */
export default function MediaBuyersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <PageContainer>
      <Suspense
        fallback={
          <>
            <Skeleton className="h-16 rounded-(--s-r-row)" />
            <ListCardSkeleton rows={3} />
          </>
        }
      >
        <MediaBuyersContent searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function MediaBuyersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const seller = await requireSeller().catch((error) => error);
  if (isAccessError(seller)) redirect({ href: seller.code === "no_seller" ? "/signup" : "/login", locale: await getLocale() });
  if (seller instanceof Error) throw seller;

  return <MediaBuyersSection searchParams={await searchParams} />;
}
