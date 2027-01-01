import * as React from "react";
import { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Ltr, Num } from "@/components/marketing/site/layout-primitives";

type OrderStatus = "new" | "shipped" | "delivered";
export type DemoOrder = { id: string; product: string; total: number; status: OrderStatus };

const STATUS_CLASS: Record<OrderStatus, string> = {
  new: "bg-amber-600 text-teal-900",
  shipped: "bg-[#e2ecfd] text-[#1d4fb8] dark:bg-[#1c3550] dark:text-[#a9c8ff]",
  delivered: "bg-[#dcf5e5] text-[#14653a] dark:bg-[#17382a] dark:text-[#7fe0a5]",
};

/** One sample order, as in the dashboard's list; a new one sits on warm paper. */
export function OrderRow({ order, labels, showId, className }: { order: DemoOrder; labels: { currency: string; status: string }; showId?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3.5 px-3.5 py-3 text-sm text-ink-900", order.status === "new" && "bg-[#fffaf0] dark:bg-[#2a2419]", className)}>
      {showId ? <Ltr className="hidden font-latin text-ink-500 min-[901px]:inline">{order.id}</Ltr> : null}
      <span className="min-w-0 truncate">{order.product}</span>
      <span className="ms-auto whitespace-nowrap">
        <Num>{order.total}</Num> {labels.currency}
      </span>
      <span className={cn("w-[84px] flex-none rounded-full py-0.5 text-center text-xs", STATUS_CLASS[order.status])}>{labels.status}</span>
    </div>
  );
}

/**
 * The home page's recurring detail (owner, 2027-01-02): the hero dashboard's newest order, again in
 * the last step and in the closing band. Decorative sample data: keep it inside an `aria-hidden` block.
 */
export async function NewOrderRow({ className }: { className?: string }) {
  const t = await getTranslations("home.demo.hero");
  const order = (t.raw("orders") as DemoOrder[]).find((entry) => entry.status === "new");
  if (!order) return null;
  return <OrderRow order={order} labels={{ currency: t("egp"), status: t("status.new") }} className={className} />;
}
