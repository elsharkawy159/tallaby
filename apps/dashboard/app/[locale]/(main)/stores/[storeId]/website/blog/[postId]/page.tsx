import { Suspense } from "react";
import { FormCardSkeleton, PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { notFound } from "next/navigation";
import { getCmsItem, listBlogCategories } from "@workspace/lib/cms/server";
import { storeUrl } from "@workspace/lib/storefront";
import { loadWebsiteStorePage } from "@/lib/stores/website-page.server";
import { toPostForm } from "../blog.lib";
import { PostEditor } from "../post-editor.client";

export const instant = true;

/** Edit one post. A post of another store (or a non-blog item) is a 404. */
export default function EditBlogPostPage({ params }: { params: Promise<{ storeId: string; postId: string }> }) {
  return (
    <Suspense fallback={<><PageHeaderSkeleton /><FormCardSkeleton rows={4} /></>}>
      <EditBlogPostPageContent params={params} />
    </Suspense>
  );
}

async function EditBlogPostPageContent({ params }: { params: Promise<{ storeId: string; postId: string }> }) {
  const { storeId, postId } = await params;
  const store = await loadWebsiteStorePage(storeId, "website.manage");
  const [found, categories] = await Promise.all([getCmsItem(store.sellerId, store.id, postId), listBlogCategories(store.sellerId, store.id)]);
  if (!found || found.collection.kind !== "blog") notFound();

  return (
    <PostEditor
      key={found.item.updatedAt}
      storeId={store.id}
      postId={found.item.id}
      initial={toPostForm(found.item)}
      publishedAt={found.item.publishedAt}
      state={found.item.state}
      liveBaseUrl={storeUrl(store.subdomain)}
      defaultAuthor={store.name}
      readOnly={store.status !== "active"}
      categories={categories ?? []}
    />
  );
}
