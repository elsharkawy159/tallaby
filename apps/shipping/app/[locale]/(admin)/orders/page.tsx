import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { OrdersData } from "./orders.data";
import { OrdersSkeleton } from "./orders.skeleton";
import type { OrdersPageProps } from "./orders.types";

export const instant = true;

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const t = await getTranslations("orders");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <Suspense fallback={<OrdersSkeleton />}>
        <OrdersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Reads the query string, so it streams below the static title. */
async function OrdersContent({ searchParams }: OrdersPageProps) {
  const params = (await searchParams) ?? {};

  // Keyed on the filters so a filter change re-suspends and shows the
  // skeleton instead of freezing the previous page's rows.
  return (
    <Suspense
      key={new URLSearchParams(
        Object.entries(params).filter(([, value]) => Boolean(value)) as [string, string][]
      ).toString()}
      fallback={<OrdersSkeleton />}
    >
      <OrdersData searchParams={params} />
    </Suspense>
  );
}
