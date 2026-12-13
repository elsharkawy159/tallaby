import { Suspense } from "react";
import { SelectStoreOnVisitData } from "./_components/select-store-on-visit.data";

/**
 * Every `/stores/<id>/…` page (F-145d). It awaits nothing, so the page's own
 * shell is unchanged; the selection sync streams into its own hole: opening a
 * store page from a link (email, bell, App Center) makes that store the
 * sidebar's selected one, so the sidebar and store-less links agree with the address.
 */
export default function StoreLayout({ children, params }: { children: React.ReactNode; params: Promise<{ storeId: string }> }) {
  return (
    <>
      {children}
      <Suspense fallback={null}>
        <SelectStoreOnVisitData params={params} />
      </Suspense>
    </>
  );
}
