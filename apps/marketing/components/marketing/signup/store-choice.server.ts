import { signupInputSchema } from "@workspace/lib/sellers";
import { parseSellerPhone } from "@workspace/lib/sellers/phone";
import { checkStoreSubdomain } from "@workspace/lib/stores/server";
import type { StoreChoiceInput } from "./signup.dto";

const NO_SELLER = "00000000-0000-0000-0000-000000000000";
const refuse = <Key extends string>(error: Key) => ({ ok: false as const, error });

/** The store address and phone a new seller typed, checked before anything is made for them. */
export async function checkStoreChoice(input: StoreChoiceInput) {
  // From any country, as on the dashboard's signup.
  const phone = parseSellerPhone(input.phone);
  if (!phone) return refuse("phoneInvalid");
  const parsed = signupInputSchema.safeParse({ ...input, phone: phone.value });
  if (!parsed.success) return refuse("invalidSubdomain");
  const check = await checkStoreSubdomain(NO_SELLER, parsed.data.subdomain);
  if (check.status !== "available") return refuse(check.status === "taken" ? "subdomainTaken" : "invalidSubdomain");
  return { ok: true as const, intent: parsed.data };
}
