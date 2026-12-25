import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isUuid } from "@workspace/lib/admin";
import { getPlatformBlogPostForAdmin } from "@workspace/lib/admin/server";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { FormSkeleton } from "@/app/(dashboard)/_components/skeletons/page-skeletons";
import { PostEditor } from "../post-editor.client";

export const metadata = { title: "Edit post" };
export const instant = true;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Edit one tallaby.com blog post. */
export default function EditBlogPostPage({ params }: PageProps) {
  return (
    <Suspense fallback={<FormSkeleton fields={6} />}>
      <EditBlogPostContent params={params} />
    </Suspense>
  );
}

async function EditBlogPostContent({ params }: PageProps) {
  const { id } = await params;
  await getCurrentAdminUser();
  if (!isUuid(id)) notFound();
  const post = await getPlatformBlogPostForAdmin(id);
  if (!post) notFound();
  return <PostEditor post={post} siteUrl={process.env.ECOMMERCE_URL ?? null} />;
}
