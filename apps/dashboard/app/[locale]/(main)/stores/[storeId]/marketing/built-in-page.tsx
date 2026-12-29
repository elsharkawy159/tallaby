import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { builtInArea, getAppBySlug, localize } from "@workspace/apps";
import { FormCardSkeleton, PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { AppScreen } from "../apps/_settings/app-screen.data";
import { BackToList } from "./back-link";

type Area = "tools" | "tracking";
type Params = Promise<{ storeId: string; slug: string }>;

/**
 * One marketing tool's or tracking tool's settings (F-193), at
 * `/marketing/tools/<slug>` and `/marketing/tracking/<slug>`. The slug comes from
 * the registry; an unknown one, or one of another part of the dashboard, is a 404.
 */
export function BuiltInPage({ params, area }: { params: Params; area: Area }) {
  return (
    <PageContainer narrow>
      <Suspense
        fallback={
          <>
            <PageHeaderSkeleton />
            <FormCardSkeleton rows={3} />
          </>
        }
      >
        <BuiltInContent params={params} area={area} />
      </Suspense>
    </PageContainer>
  );
}

async function BuiltInContent({ params, area }: { params: Params; area: Area }) {
  const [{ storeId, slug }, locale] = await Promise.all([params, getLocale()]);
  const manifest = getAppBySlug(slug);
  if (!manifest || builtInArea(manifest.id) !== area) notFound();
  return (
    <>
      <PageHeader
        title={<bdi>{localize(manifest.name, locale)}</bdi>}
        description={localize(manifest.summary, locale)}
        actions={<BackToList storeId={storeId} list={area} />}
      />
      <AppScreen storeId={storeId} manifest={manifest} />
    </>
  );
}
