// apps/ecommerce/actions/customer.ts
"use server";

import {
  db,
  users,
  userAddresses,
  paymentMethods,
  notifications,
  orders,
  eq,
  and,
  desc,
} from "@workspace/db";
import { isSavedAddress } from "@workspace/lib/shipping/contact-address/server";
import { getUser } from "./auth";
import {
  getCurrentUserId,
  getOrCreateCurrentUserId,
} from "@/lib/get-current-user-id";
import { syncGuestProfileFromFirstAddress } from "@/lib/guest-user";
import {
  parseAddressInput,
  parsePaymentMethodInput,
  parsePreferencesInput,
  isUuid,
  type AddressInput,
  type PaymentMethodInput,
  type PreferencesInput,
} from "@/lib/customer-input.lib";
import { createRateLimiter } from "@workspace/lib/http/rate-limit";
import { revalidatePath } from "next/cache";

// The same allowance as the simple checkout form (actions/checkout-address.ts).
const addressLimiter = createRateLimiter({ limit: 40, windowMs: 60_000 });
const TOO_MANY = { success: false as const, error: "Too many attempts. Try again in a minute." };

export async function getCustomerProfile() {
  try {
    const user = await getUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    const profile = await db.query.users.findFirst({
      where: eq(users.id, user.user.id),
      with: {
        userAddresses: {
          where: isSavedAddress,
          orderBy: [desc(userAddresses.isDefault)],
        },
        paymentMethods: {
          orderBy: [desc(paymentMethods.isDefault)],
        },
        orders: {
          limit: 5,
          orderBy: [desc(orders.createdAt)],
        },
        wishlists: {
          limit: 3,
        },
      },
    });

    return { success: true, data: profile };
  } catch (error) {
    console.error("Error fetching profile:", error);
    return { success: false, error: "Failed to fetch profile" };
  }
}

export async function addAddress(input: AddressInput) {
  try {
    const data = parseAddressInput(input);
    if (!data) return { success: false, error: "Invalid address" };

    // Create guest user if needed when adding an address
    const userId = await getOrCreateCurrentUserId();
    if (!userId) {
      return { success: false, error: "Unable to get or create user ID" };
    }
    if (!addressLimiter.check(userId)) return TOO_MANY;

    const newAddress = await db.transaction(async (tx) => {
      await syncGuestProfileFromFirstAddress(tx, userId, {
        fullName: data.fullName,
        phone: data.phone,
      });

      if (data.isDefault) {
        await tx
          .update(userAddresses)
          .set({ isDefault: false })
          .where(eq(userAddresses.userId, userId));
      }

      const [address] = await tx
        .insert(userAddresses)
        .values({
          ...data,
          userId,
        })
        .returning();

      return address;
    });

    if (!newAddress) {
      return { success: false, error: "Failed to add address" };
    }

    // Revalidate relevant paths to refresh cached data
    revalidatePath("/cart/checkout");
    revalidatePath("/profile");
    revalidatePath("/profile/addresses");

    return { success: true, data: newAddress };
  } catch (error) {
    console.error("Error adding address:", error);
    return { success: false, error: "Failed to add address" };
  }
}

export async function updateAddress(
  addressId: string,
  input: AddressInput
) {
  try {
    const data = parseAddressInput(input);
    if (!data || !isUuid(addressId)) return { success: false, error: "Invalid address" };

    const userId = await getCurrentUserId();
    if (!userId) {
      return { success: false, error: "Unable to get user ID" };
    }
    if (!addressLimiter.check(userId)) return TOO_MANY;

    // If setting as default, unset other defaults
    if (data.isDefault) {
      await db
        .update(userAddresses)
        .set({ isDefault: false })
        .where(eq(userAddresses.userId, userId));
    }

    const [updated] = await db
      .update(userAddresses)
      .set({
        ...data,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(eq(userAddresses.id, addressId), eq(userAddresses.userId, userId))
      )
      .returning();

    if (!updated) {
      return { success: false, error: "Address not found" };
    }

    // Revalidate relevant paths to refresh cached data
    revalidatePath("/cart/checkout");
    revalidatePath("/profile");
    revalidatePath("/profile/addresses");

    return { success: true, data: updated };
  } catch (error) {
    console.error("Error updating address:", error);
    return { success: false, error: "Failed to update address" };
  }
}

export async function deleteAddress(addressId: string) {
  try {
    const user = await getUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    await db
      .delete(userAddresses)
      .where(
        and(
          eq(userAddresses.id, addressId),
          eq(userAddresses.userId, user.user.id)
        )
      );

    // Revalidate relevant paths to refresh cached data
    revalidatePath("/cart/checkout");
    revalidatePath("/profile");
    revalidatePath("/profile/addresses");

    return { success: true, message: "Address deleted" };
  } catch (error) {
    console.error("Error deleting address:", error);
    return { success: false, error: "Failed to delete address" };
  }
}

export async function setDefaultAddress(addressId: string) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return { success: false, error: "Unable to get user ID" };
    }

    // First, unset all other default addresses
    await db
      .update(userAddresses)
      .set({ isDefault: false })
      .where(eq(userAddresses.userId, userId));

    // Then set the specified address as default
    const [updated] = await db
      .update(userAddresses)
      .set({ isDefault: true })
      .where(
        and(eq(userAddresses.id, addressId), eq(userAddresses.userId, userId))
      )
      .returning();

    if (!updated) {
      return { success: false, error: "Address not found" };
    }

    // Revalidate relevant paths to refresh cached data
    revalidatePath("/cart/checkout");
    revalidatePath("/profile");
    revalidatePath("/profile/addresses");

    return { success: true, data: updated, message: "Default address updated" };
  } catch (error) {
    console.error("Error setting default address:", error);
    return { success: false, error: "Failed to set default address" };
  }
}

export async function getAddresses() {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return { success: false, error: "Unable to get user ID" };
    }

    const addresses = await db.query.userAddresses.findMany({
      where: and(eq(userAddresses.userId, userId), isSavedAddress),
      orderBy: [desc(userAddresses.isDefault), desc(userAddresses.createdAt)],
    });

    return { success: true, data: addresses };
  } catch (error) {
    console.error("Error fetching addresses:", error);
    return { success: false, error: "Failed to fetch addresses" };
  }
}

export async function addPaymentMethod(input: PaymentMethodInput) {
  try {
    const data = parsePaymentMethodInput(input);
    if (!data) return { success: false, error: "Invalid payment method" };

    const user = await getUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    if (data.billingAddressId) {
      const own = await db.query.userAddresses.findFirst({
        where: and(eq(userAddresses.id, data.billingAddressId), eq(userAddresses.userId, user.user.id)),
        columns: { id: true },
      });
      if (!own) return { success: false, error: "Address not found" };
    }

    // If setting as default, unset other defaults
    if (data.isDefault) {
      await db
        .update(paymentMethods)
        .set({ isDefault: false })
        .where(eq(paymentMethods.userId, user.user.id));
    }

    const [newMethod] = await db
      .insert(paymentMethods)
      .values({
        ...data,
        userId: user.user.id,
        isDefault: data.isDefault || false,
      })
      .returning();

    return { success: true, data: newMethod };
  } catch (error) {
    console.error("Error adding payment method:", error);
    return { success: false, error: "Failed to add payment method" };
  }
}

export async function getNotifications() {
  try {
    const user = await getUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    const userNotifications = await db.query.notifications.findMany({
      where: eq(notifications.userId, user.user.id),
      orderBy: [desc(notifications.createdAt)],
      limit: 50,
    });

    return { success: true, data: userNotifications };
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return { success: false, error: "Failed to fetch notifications" };
  }
}

export async function markNotificationRead(notificationId: string) {
  try {
    const user = await getUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    await db
      .update(notifications)
      .set({
        isRead: true,
        readAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, user.user.id)
        )
      );

    return { success: true };
  } catch (error) {
    console.error("Error marking notification read:", error);
    return { success: false, error: "Failed to update notification" };
  }
}

export async function updatePreferences(input: PreferencesInput) {
  try {
    const data = parsePreferencesInput(input);
    if (!data) return { success: false, error: "Invalid preferences" };

    const user = await getUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    const [updated] = await db
      .update(users)
      .set({
        ...data,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, user.user.id))
      .returning();

    return { success: true, data: updated };
  } catch (error) {
    console.error("Error updating preferences:", error);
    return { success: false, error: "Failed to update preferences" };
  }
}
