import { type NextRequest, NextResponse } from "next/server";
import { loadShipbluLabels } from "@workspace/lib/shipping/shipblu-ship";
import { isAccessError, requireOrdersStoreAccess } from "@/lib/auth/require-seller.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * ShipBlu labels as one PDF for orders of one store (F-210):
 * `/api/shipblu/labels?storeId=…&orders=id,id`. Access as in the Bosta labels
 * route; the lib keeps only that store's ShipBlu shipments.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const storeId = params.get("storeId") ?? "";
  const orderIds = (params.get("orders") ?? "").split(",").filter((id) => UUID.test(id));
  if (!UUID.test(storeId) || orderIds.length === 0) return new NextResponse("Bad request", { status: 400 });

  try {
    const { seller, store } = await requireOrdersStoreAccess(storeId, "orders.view");
    const result = await loadShipbluLabels(seller.sellerId, store.id, orderIds);
    if (!result.ok) {
      const status = result.error === "not_found" || result.error === "not_connected" ? 404 : result.error === "too_many" ? 400 : 502;
      return new NextResponse(`ShipBlu labels: ${result.error}`, { status });
    }
    return new NextResponse(Buffer.from(result.pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="shipblu-labels.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (isAccessError(error)) return new NextResponse("Not found", { status: 404 });
    console.error("[shipblu] labels failed", (error as Error)?.name);
    return new NextResponse("Something went wrong", { status: 500 });
  }
}
