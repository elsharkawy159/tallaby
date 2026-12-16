import { Suspense } from "react";
import { FormCardSkeleton, PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getStoreForm } from "@workspace/lib/store-forms/server";
import { loadWebsiteStorePage } from "@/lib/stores/website-page.server";
import { FormEditor } from "./form-editor.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeForms.editor");
  return { title: t("title") };
}

/** Field editor for one form; the form must belong to this store (404 otherwise). */
export default function StoreFormEditorPage({ params }: { params: Promise<{ storeId: string; formId: string }> }) {
  return (
    <Suspense fallback={<><PageHeaderSkeleton /><FormCardSkeleton rows={4} /></>}>
      <StoreFormEditorPageContent params={params} />
    </Suspense>
  );
}

async function StoreFormEditorPageContent({ params }: { params: Promise<{ storeId: string; formId: string }> }) {
  const { storeId, formId } = await params;
  const store = await loadWebsiteStorePage(storeId, "website.manage");
  const form = await getStoreForm(store.sellerId, store.id, formId);
  if (!form) notFound();

  return (
    <FormEditor
      storeId={store.id}
      formId={form.id}
      readOnly={store.status !== "active"}
      initial={{
        name: form.name,
        description: form.description ?? "",
        status: form.status,
        fields: form.fields,
        settings: form.settings,
      }}
    />
  );
}
