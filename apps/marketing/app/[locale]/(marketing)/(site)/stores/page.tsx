import type { Metadata } from "next";
import { StoreDirectoryPage, storeDirectoryMetadata } from "@/components/marketing/stores/store-directory";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return storeDirectoryMetadata(locale, 1);
}

/**
 * tallaby.com/stores: the stores selling on Tallaby (owner, 2026-11-14). The list is a cached read
 * (15 minutes, `getDirectoryStores`); the static page is rebuilt at most this often.
 */
export default function StoresPage() {
  return <StoreDirectoryPage page={1} />;
}
