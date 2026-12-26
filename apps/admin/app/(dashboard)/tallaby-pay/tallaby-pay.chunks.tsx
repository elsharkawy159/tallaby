import Link from "next/link";
import { LoadError, NoAccess } from "@/components/admin-ui";
import { orderLabel } from "./tallaby-pay.lib";

/** What a Tallaby Pay page shows when its loader returned an error. */
export function PayLoadError({ error }: { error: "forbidden" | "failed" }) {
  return error === "forbidden" ? <NoAccess to="see Tallaby Pay" /> : <LoadError message="Tallaby Pay could not be loaded." />;
}

/** The order a payment belongs to, "deposit" when it paid only that part; a dash once the order is gone. */
export function OrderLink({ orderId, orderNumber, deposit }: { orderId: string | null; orderNumber: string | null; deposit: boolean }) {
  return (
    <span className="whitespace-nowrap">
      {orderId ? (
        <Link href={`/orders/${orderId}`} className="hover:underline">
          {orderLabel(orderId, orderNumber)}
        </Link>
      ) : (
        "—"
      )}
      {deposit && <span className="ms-1 text-xs text-muted-foreground">deposit</span>}
    </span>
  );
}
