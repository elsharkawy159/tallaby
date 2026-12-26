import { z } from "zod";

export const sellerStatusUpdateSchema = z.object({
  sellerId: z.string().uuid("Seller ID must be a valid UUID"),
  status: z.enum(["pending", "approved", "suspended", "restricted"]),
});
