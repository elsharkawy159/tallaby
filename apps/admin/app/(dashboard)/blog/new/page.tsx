import { Suspense } from "react";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { FormSkeleton } from "@/app/(dashboard)/_components/skeletons/page-skeletons";
import { PostEditor } from "../post-editor.client";

export const metadata = { title: "New post" };
export const instant = true;

/** A new tallaby.com blog post. */
export default function NewBlogPostPage() {
  return (
    <Suspense fallback={<FormSkeleton fields={6} />}>
      <NewBlogPostContent />
    </Suspense>
  );
}

/** The editor renders only after the admin check, as before. */
async function NewBlogPostContent() {
  await getCurrentAdminUser();
  return <PostEditor siteUrl={process.env.ECOMMERCE_URL ?? null} />;
}
