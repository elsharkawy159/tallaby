import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Receipt } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { getOrderById } from "@/actions/orders";
import { AdminPage, PageSkeleton } from "@/components/admin-ui";
import { orderHref } from "../../../_components/entity/entity-href.lib";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { ArabicInvoice } from "./arabic-invoice";
import { toInvoiceData } from "./invoice-data.lib";

export const metadata = { title: "Order invoice" };
export const instant = true;

interface OrderInvoicePageProps {
  params: Promise<{ id: string }>;
}

export default function OrderInvoicePage({ params }: OrderInvoicePageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <OrderInvoiceData params={params} />
    </Suspense>
  );
}

async function OrderInvoiceData({ params }: OrderInvoicePageProps) {
  const { id } = await params;
  const result = await getOrderById(id);

  if (!result.success || !result.data) {
    notFound();
  }

  const order = result.data;

  return (
    <AdminPage
      header={
        <IdentityHeader
          className="no-print"
          back={{ href: orderHref(id), label: `Order ${order.orderNumber}` }}
          title={`Invoice of ${order.orderNumber}`}
          icon={Receipt}
          subtitle="In Arabic, for the customer. Print it, copy it as an image or send it on WhatsApp."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href={`${orderHref(id)}/edit`}>
                <Pencil aria-hidden />
                Edit prices
              </Link>
            </Button>
          }
        />
      }
    >
      {/* A block, so the invoice keeps its full width. */}
      <div>
        <ArabicInvoice data={toInvoiceData(order)} />
      </div>
    </AdminPage>
  );
}
