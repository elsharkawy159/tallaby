"use server";

import { and, db, eq, orderItems } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { isUuid } from "@workspace/lib/admin";
import { parseCustomerInputsSnapshot, snapshotFiles } from "@workspace/lib/products/customer-fields";
import { signCustomerUploadDownload, signCustomerUploadViews } from "@workspace/lib/products/customer-fields/server";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";

export interface OrderUploadLink {
  path: string;
  view: string;
  download: string | null;
}

/** Short links to the photos a customer added to one order line (private bucket). Null when they can't be read. */
export async function getOrderItemUploads(orderId: string, orderItemId: string): Promise<OrderUploadLink[] | null> {
  try {
    await getCurrentAdminUser();
    if (!isUuid(orderId) || !isUuid(orderItemId)) return null;
    const [item] = await db
      .select({ customerInputs: orderItems.customerInputs })
      .from(orderItems)
      .where(and(eq(orderItems.id, orderItemId), eq(orderItems.orderId, orderId)));
    const paths = snapshotFiles(parseCustomerInputsSnapshot(item?.customerInputs));
    const views = await signCustomerUploadViews(paths);
    return await Promise.all(
      paths
        .filter((path) => views[path])
        .map(async (path, index) => ({
          path,
          view: views[path]!,
          download: await signCustomerUploadDownload(path, `order-${orderId.slice(0, 8)}-${index + 1}.${path.split(".").pop() ?? "jpg"}`),
        })),
    );
  } catch (error) {
    logServerError("admin", "order photos failed", { orderId, orderItemId }, error);
    return null;
  }
}
