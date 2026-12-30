import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import type { WithdrawActionError } from "./earn.dto";

/** A page of partners.tallaby.com in the seller's language. The same account is signed in there. */
export const partnersHref = (path: `/${string}`, locale: string) => `${partnersOrigin()}${locale === "ar" ? "" : `/${locale}`}${path}`;

/** Refusals only partners.tallaby.com can solve: they come once `partners_open` is on, also while this form is open. */
const PARTNER_SITE_ERRORS = ["moved", "id_required", "id_pending", "id_rejected", "name_mismatch"] as const satisfies readonly WithdrawActionError[];
export type PartnerSiteError = (typeof PARTNER_SITE_ERRORS)[number];

export const isPartnerSiteError = (error: WithdrawActionError): error is PartnerSiteError => (PARTNER_SITE_ERRORS as readonly string[]).includes(error);
