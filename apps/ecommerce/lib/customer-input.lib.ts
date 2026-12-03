import { addressSchema } from "@workspace/lib/address";
import { z } from "zod";

/**
 * What a shopper may write about themselves (actions/customer.ts). A server
 * action is a public endpoint, so its argument types check nothing: these parse
 * the input and keep only the listed fields. The row's id and owner, and on
 * `users` the role and the verified and suspended flags, never come from here.
 */

export const isUuid = (value: unknown): value is string => z.uuid().safeParse(value).success;

/** The rules of the address form itself. Its `id` and `userId` are dropped. */
export type AddressInput = z.input<typeof addressSchema>;

export function parseAddressInput(input: unknown) {
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return null;
  const { id: _id, userId: _userId, ...address } = parsed.data;
  return address;
}

const preferencesSchema = z.object({
  receiveMarketingEmails: z.boolean().optional(),
  preferredLanguage: z.string().min(2).max(10).optional(),
  defaultCurrency: z.string().regex(/^[A-Z]{3}$/).optional(),
});
export type PreferencesInput = z.input<typeof preferencesSchema>;
export const parsePreferencesInput = (input: unknown) => preferencesSchema.safeParse(input).data ?? null;

const paymentMethodSchema = z.object({
  type: z.enum(["card", "wallet", "bank"]),
  provider: z.string().max(100).optional(),
  paymentData: z.unknown().optional(),
  nickname: z.string().max(100).optional(),
  last4: z.string().max(4).optional(),
  expiryMonth: z.string().max(2).optional(),
  expiryYear: z.string().max(4).optional(),
  isDefault: z.boolean().optional(),
  billingAddressId: z.uuid().optional(),
});
export type PaymentMethodInput = z.input<typeof paymentMethodSchema>;
export const parsePaymentMethodInput = (input: unknown) => paymentMethodSchema.safeParse(input).data ?? null;
