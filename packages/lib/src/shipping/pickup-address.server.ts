import { and, db, eq, sql, userAddresses, users } from "@workspace/db";
import type { PickupPlace } from "../stores/fulfillment-options.lib";

/** `country` is the store's own, as saved on addresses ("Egypt"). */
export type PickupCustomer = { fullName: string; phone: string; country?: string };

/**
 * The address row of a pickup order (0232, ROADMAP.md F-194): the customer's
 * name and phone with the shop's address, so everything that reads an order's
 * customer from its address keeps working. Marked `is_pickup`, it is never one
 * of the customer's saved addresses. The same customer and place reuse one row.
 * `userId` comes from the session and `place` from the store's own settings.
 */
export async function savePickupAddressRow(userId: string, customer: PickupCustomer, place: PickupPlace, q: typeof db = db): Promise<string> {
  const { fullName, phone, country = "Egypt" } = customer;
  return q.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`checkout-address:${userId}`}, 0))`);
    const same = await tx.query.userAddresses.findFirst({
      where: and(
        eq(userAddresses.userId, userId),
        eq(userAddresses.isPickup, true),
        eq(userAddresses.fullName, fullName),
        eq(userAddresses.phone, phone),
        eq(userAddresses.country, country),
        eq(userAddresses.addressLine1, place.address),
        eq(userAddresses.city, place.name),
      ),
      columns: { id: true },
    });
    if (same) return same.id;

    // A guest's first order names them, as a first delivery address does.
    await tx
      .update(users)
      .set({ fullName, phone, updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(users.id, userId),
          eq(users.isGuest, true),
          sql`NOT EXISTS (SELECT 1 FROM user_addresses a WHERE a.user_id = ${userId})`,
        ),
      );
    const [created] = await tx
      .insert(userAddresses)
      .values({
        fullName,
        phone,
        userId,
        addressType: "shipping",
        addressLine1: place.address,
        city: place.name,
        state: "",
        postalCode: "",
        country,
        isDefault: false,
        isPickup: true,
      })
      .returning({ id: userAddresses.id });
    return created!.id;
  });
}
