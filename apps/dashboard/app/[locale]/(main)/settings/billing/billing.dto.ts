import { z } from "zod";

/** What the seller wants printed on their invoices (`sellers.billing_details`, 0233). Every field is optional; "" clears it. */
export const billingDetailsSchema = z.object({
  companyName: z.string().trim().max(120).default(""),
  address: z.string().trim().max(300).default(""),
  taxNumber: z
    .string()
    .trim()
    .max(40)
    .regex(/^[\p{L}\p{N}\s/-]*$/u, "billing.taxNumber")
    .default(""),
});

export type BillingDetails = z.infer<typeof billingDetailsSchema>;

/** The stored column, or empty details when there are none (or they don't parse). */
export function parseBillingDetails(value: unknown): BillingDetails {
  const parsed = billingDetailsSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : { companyName: "", address: "", taxNumber: "" };
}
