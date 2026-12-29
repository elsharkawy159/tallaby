import { getTranslations } from "next-intl/server";
import { walletNote } from "../../wallet/wallet-notes.lib";
import type { InvoiceRow } from "./billing-data.server";
import { invoiceDate, planChargePeriod } from "./billing.lib";

/** What an invoice is for, in words, and the dates a plan charge covers. */
export async function invoiceItem(row: Pick<InvoiceRow, "description" | "metadata">, locale: string): Promise<{ name: string; period: string | null }> {
  const t = await getTranslations({ locale, namespace: "storeWallet.notes" });
  const note = walletNote(row.description);
  const period = planChargePeriod(row.metadata);
  return {
    name: note ? t(note.key, note.values) : (row.description ?? ""),
    period: period ? `${invoiceDate(period.start, locale)} – ${invoiceDate(period.end, locale)}` : null,
  };
}
