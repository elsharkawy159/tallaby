import { Suspense } from "react";
import { connection } from "next/server";
import { getTodoCounts } from "../todo/todo.server";
import { SectionTabs } from "./section-tabs.client";

/**
 * The tab bar that joins pages sharing one menu link (Wallets and To review,
 * Shipping and Fulfillment…), from the menu config, rendered once in the
 * layout. The tabs show at once; their counts stream in.
 */
export function SectionTabsBar() {
  return (
    <Suspense
      fallback={
        // The address is request data on [id] pages, which have no bar.
        <Suspense fallback={null}>
          <SectionTabs counts={{}} />
        </Suspense>
      }
    >
      <SectionTabsData />
    </Suspense>
  );
}

async function SectionTabsData() {
  await connection();
  return <SectionTabs counts={await getTodoCounts()} />;
}
