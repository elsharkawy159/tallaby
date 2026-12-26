import { Suspense, type ReactNode } from "react";
import { AdminPage } from "@/components/admin-ui";
import { menuPage } from "../_components/layout/sidebar.config";
import { TallabyPayTabs } from "./tallaby-pay.client";
import { loadTallabyPayQueueCounts } from "./tallaby-pay.data";

/**
 * Admin › Tallaby Pay (ROADMAP.md F-100g; design §8). Shoppers of stores with
 * the «طلبي باي» app pay on Tallaby's EasyKash account; Tallaby keeps its fee
 * and owes each store the rest until it is withdrawn. Never cached: the title
 * and tabs are the static frame, the open-work counts stream in.
 */
export default function TallabyPayLayout({ children }: { children: ReactNode }) {
  return (
    <AdminPage
      title={menuPage("/tallaby-pay").title}
      description="Customers of stores with Tallaby Pay pay into Tallaby's EasyKash account. Tallaby keeps its fee and holds the rest for the store until the seller withdraws it. Every action here is logged."
      tabs={
        <Suspense fallback={<TallabyPayTabs counts={null} />}>
          <TallabyPayTabsData />
        </Suspense>
      }
    >
      {children}
    </AdminPage>
  );
}

async function TallabyPayTabsData() {
  return <TallabyPayTabs counts={(await loadTallabyPayQueueCounts()).data} />;
}
