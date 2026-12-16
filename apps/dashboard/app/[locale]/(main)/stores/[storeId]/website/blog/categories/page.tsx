import { Suspense } from "react";
import { PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { ListCardSkeleton } from "@/app/[locale]/(main)/_components/home.skeletons";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { listBlogCategories } from "@workspace/lib/cms/server";
import { loadWebsiteStorePage } from "@/lib/stores/website-page.server";
import { BlogCategories } from "./blog-categories.client";

export const instant = true;

/**
 * Website › Blog › Categories (owner, 2026-11-27): the store's blog
 * categories, in order, with their post counts. Seller data: never cached.
 * A foreign store (or a seller outside the store-builder rollout) is a 404.
 */
export default function BlogCategoriesPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <Suspense fallback={<><PageHeaderSkeleton /><ListCardSkeleton rows={5} /></>}>
      <BlogCategoriesPageContent params={params} />
    </Suspense>
  );
}

async function BlogCategoriesPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadWebsiteStorePage(storeId, "website.manage");
  const [t, categories] = await Promise.all([getTranslations("websiteBlog.categories"), listBlogCategories(store.sellerId, store.id)]);
  if (!categories) notFound();
  return <BlogCategories storeId={store.id} initial={categories} readOnly={store.status !== "active"} title={t("title")} description={t("subtitle")} />;
}
