import { and, db, eq, ne, sql, userAddresses, users } from "@workspace/db";

/**
 * An order with only digital products asks for no address (ROADMAP.md F-108f),
 * but everything that reads an order's customer reads it from its address row.
 * So the name and phone get a row of their own, marked by an empty
 * `address_line1` (a real address has 5 characters or more). It is never one of
 * the customer's saved addresses: lists of those use `isSavedAddress`, which
 * leaves out a pickup order's row (F-194) too.
 */
export const isSavedAddress = and(eq(userAddresses.isPickup, false), ne(userAddresses.addressLine1, ""))!;

/** `userId` comes from the session. `country` is the store's own, as saved on addresses ("Egypt"). */
export async function saveContactAddressRow(
  userId: string,
  { fullName, phone, country = "Egypt" }: { fullName: string; phone: string; country?: string },
  q: typeof db = db,
): Promise<string> {
  return q.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`checkout-address:${userId}`}, 0))`);
    const same = await tx.query.userAddresses.findFirst({
      where: and(
        eq(userAddresses.userId, userId),
        eq(userAddresses.addressLine1, ""),
        eq(userAddresses.fullName, fullName),
        eq(userAddresses.phone, phone),
        eq(userAddresses.country, country),
      ),
      columns: { id: true },
    });
    if (same) return same.id;

    // A guest's first order names them, as a first delivery address does.
    await tx
      .update(users)
      .set({ fullName, phone, updatedAt: new Date().toISOString() })
      .where(and(eq(users.id, userId), eq(users.isGuest, true), sql`NOT EXISTS (SELECT 1 FROM user_addresses a WHERE a.user_id = ${userId})`));
    const [created] = await tx
      .insert(userAddresses)
      .values({ userId, fullName, phone, country, addressType: "billing", addressLine1: "", city: "", state: "", postalCode: "", isDefault: false })
      .returning({ id: userAddresses.id });
    return created!.id;
  });
}
