import { Suspense } from "react";
import { AddProductSkeleton } from "../add-product.skeleton";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { aiConfigured } from "@workspace/ai";
import { loadProductStorePage } from "@/lib/products/product-store.server";
import { FromFile } from "./from-file.client";

export const instant = true;

/** Covers the server actions on this page too (Next docs, maxDuration): one batch writes copy, stores photos and saves. */
export const maxDuration = 60;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("bulkFileImport");
  return { title: t("title"), description: t("subtitle") };
}

export default function FromFilePage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <Suspense fallback={<AddProductSkeleton />}>
      <FromFilePageContent params={params} />
    </Suspense>
  );
}

async function FromFilePageContent({ params }: { params: Promise<{ storeId: string }> }) {
  await loadProductStorePage((await params).storeId, "products.manage");
  return <FromFile aiEnabled={aiConfigured()} />;
}
