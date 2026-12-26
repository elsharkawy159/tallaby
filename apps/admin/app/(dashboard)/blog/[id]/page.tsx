import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isUuid } from "@workspace/lib/admin";
import { getPlatformBlogPostForAdmin } from "@workspace/lib/admin/server";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPage, LoadError, PageSkeleton } from "@/components/admin-ui";
import { logServerError } from "@workspace/db/log";
import { BackToPosts } from "../back-to-posts";
import { PostEditor } from "../post-editor.client";

export const metadata = { title: "Edit post" };
export const instant = true;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Edit one tallaby.com blog post. */
export default function EditBlogPostPage({ params }: PageProps) {
  return (
    <AdminPage title="Edit post" description="Changes show on tallaby.com as soon as you press Update." actions={<BackToPosts />}>
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <EditBlogPostContent params={params} />
      </Suspense>
    </AdminPage>
  );
}

async function EditBlogPostContent({ params }: PageProps) {
  const { id } = await params;
  await getCurrentAdminUser();
  if (!isUuid(id)) notFound();
  let post: Awaited<ReturnType<typeof getPlatformBlogPostForAdmin>>;
  try {
    post = await getPlatformBlogPostForAdmin(id);
  } catch (error) {
    logServerError("admin", "blog post load failed", {}, error);
    return <LoadError message="This post could not be loaded." />;
  }
  if (!post) notFound();
  return <PostEditor post={post} siteUrl={process.env.ECOMMERCE_URL ?? null} />;
}
