import { db, notifications } from "@workspace/db";

/**
 * Adds a row to a shopper's bell. Not a server action on purpose: it writes to
 * any user and checks nobody, so only server code that already did may call it.
 */
export async function createNotification(data: {
  userId: string;
  type: "order_update" | "shipment_update" | "price_drop" | "review_response" | "marketing";
  title: string;
  message: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(notifications).values(data);
  } catch (error) {
    console.error("Error creating notification:", error);
  }
}
