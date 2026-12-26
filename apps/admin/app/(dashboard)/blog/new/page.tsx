import { Suspense } from "react";
import { AdminPage, PageSkeleton } from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { BackToPosts } from "../back-to-posts";
import { PostEditor } from "../post-editor.client";

export const metadata = { title: "New post" };
export const instant = true;

/** A new tallaby.com blog post. */
export default function NewBlogPostPage() {
  return (
    <AdminPage title="New post" description="A post for the tallaby.com blog, in Arabic, English or both." actions={<BackToPosts />}>
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <NewBlogPostContent />
      </Suspense>
    </AdminPage>
  );
}

/** The editor renders only after the admin check, as before. */
async function NewBlogPostContent() {
  await getCurrentAdminUser();
  return <PostEditor siteUrl={process.env.ECOMMERCE_URL ?? null} />;
}
