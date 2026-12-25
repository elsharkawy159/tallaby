import { realEmail } from "@workspace/lib/customers";
import { toWhatsAppNumber } from "@workspace/ui/lib/contact";

export interface AccountContact {
  supportPhone?: string | null;
  supportEmail?: string | null;
  ownerPhone?: string | null;
  ownerEmail?: string | null;
}

export interface ContactLine {
  value: string;
  /** Whose it is, only when support and owner differ. */
  owner: "Support" | "Owner" | null;
}

function pair(support: string | null, owner: string | null, same: (a: string, b: string) => boolean): ContactLine[] {
  if (support && owner && !same(support, owner)) {
    return [
      { value: support, owner: "Support" },
      { value: owner, owner: "Owner" },
    ];
  }
  const only = support ?? owner;
  return only ? [{ value: only, owner: null }] : [];
}

/** The support contact, then the owner's when it is a different one. Made-up emails of phone sign-ups are left out. */
export function contactLines(contact: AccountContact): { phones: ContactLine[]; emails: ContactLine[] } {
  const digits = (value: string) => toWhatsAppNumber(value) ?? value.replace(/\D/g, "");
  return {
    phones: pair(contact.supportPhone?.trim() || null, contact.ownerPhone?.trim() || null, (a, b) => digits(a) === digits(b)),
    emails: pair(realEmail(contact.supportEmail), realEmail(contact.ownerEmail), (a, b) => a.toLowerCase() === b.toLowerCase()),
  };
}
