import { redirect } from "next/navigation";

import { getShippingUser } from "@/lib/auth";

import { RiderAvailabilityToggle } from "./rider-availability-toggle";
import { RiderRealtime } from "./rider-realtime";

/**
 * The rider role check (moved unchanged from the layout so the layout awaits
 * nothing), then the parts that need the signed-in rider. `getShippingUser`
 * is React.cache-wrapped: one auth round trip per request.
 */
export async function RiderSession() {
  const user = await getShippingUser();

  if (!user) redirect("/login");
  if (user.isSuspended) redirect("/login?error=forbidden");
  if (user.role !== "driver") redirect("/");

  return (
    <>
      {/* The rider id comes from the session above, never from the client. */}
      <RiderRealtime riderId={user.id} />
      <RiderAvailabilityToggle isAvailable={user.isAvailable} />
    </>
  );
}
