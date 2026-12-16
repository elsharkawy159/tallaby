import { Suspense } from "react";
import { FormCardSkeleton, PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { listBlogCategories } from "@workspace/lib/cms/server";
import { storeUrl } from "@workspace/lib/storefront";
import { loadWebsiteStorePage } from "@/lib/stores/website-page.server";
import { EMPTY_POST } from "../blog.lib";
import { PostEditor } from "../post-editor.client";

export const instant = true;

export default function NewBlogPostPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <Suspense fallback={<><PageHeaderSkeleton /><FormCardSkeleton rows={4} /></>}>
      <NewBlogPostPageContent params={params} />
    </Suspense>
  );
}

async function NewBlogPostPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadWebsiteStorePage(storeId, "website.manage");
  const categories = await listBlogCategories(store.sellerId, store.id);
  return (
    <PostEditor
      storeId={store.id}
      postId={null}
      initial={EMPTY_POST}
      publishedAt={null}
      liveBaseUrl={storeUrl(store.subdomain)}
      defaultAuthor={store.name}
      readOnly={store.status !== "active"}
      categories={categories ?? []}
    />
  );
}
