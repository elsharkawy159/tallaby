import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { isUuid } from "@/lib/auth/access.lib";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { getInvoice, loadBillingParty } from "@/app/[locale]/(main)/settings/billing/billing-data.server";
import { billingTabHref, invoiceDate, invoiceHref, invoiceNumber } from "@/app/[locale]/(main)/settings/billing/billing.lib";
import { invoiceItem } from "@/app/[locale]/(main)/settings/billing/invoice-item.server";
import { walletMoney } from "@/app/[locale]/(main)/wallet/store-wallet.lib";
import { parsePrintLocale } from "../../orders/print-orders.lib";
import { PrintToolbar } from "../../orders/print-toolbar.client";
import { PRINT_CSS } from "../../print-css";

// Print view: the whole sheet renders at once before printing; blocking is intended.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("billing.invoice");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** One Tallaby invoice (F-195), on A4: the session seller's own wallet charge, or a 404. */
export default async function PrintInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ entryId: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ entryId }, { lang }, dashboardLocale] = await Promise.all([params, searchParams, getLocale()]);
  if (!isUuid(entryId)) notFound();
  const seller = await requireSeller().catch((error: unknown) => {
    if (isAccessError(error)) return null;
    throw error;
  });
  if (!seller) return redirect({ href: "/", locale: dashboardLocale });

  const locale = parsePrintLocale(lang, dashboardLocale === "en" ? "en" : "ar");
  const [invoice, party, t] = await Promise.all([
    getInvoice(seller.sellerId, entryId),
    loadBillingParty(seller.sellerId),
    getTranslations({ locale, namespace: "billing.invoice" }),
  ]);
  if (!invoice) notFound();
  const item = await invoiceItem(invoice, locale);
  const amount = walletMoney(Math.abs(Number(invoice.amount)), invoice.currency, locale);
  const number = invoiceNumber(invoice);
  const { companyName, address, taxNumber } = party.details;

  return (
    <div className="min-h-screen bg-muted print:bg-white" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <style>{`${PRINT_CSS}\n@page { size: A4; margin: 0; }`}</style>
      <PrintToolbar
        autoPrint={false}
        title={`${t("title")} · ${number}`}
        printLabel={t("print")}
        closeLabel={t("close")}
        closeHref={billingTabHref("invoices")}
        languages={(["ar", "en"] as const).map((l) => ({
          href: `${invoiceHref(entryId)}?lang=${l}`,
          label: l === "ar" ? "عربي" : "English",
          active: l === locale,
        }))}
      />
      <div className="px-4 pb-8 print:p-0">
        <article className="print-sheet print-sheet-a4 flex flex-col gap-8 text-[13px]">
          <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-black pb-4">
            <div className="flex items-center gap-3">
              {/* A plain <img>: the print dialog waits for it, and next/image would lazy-load it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo/logo.png" alt="" className="size-14 rounded-md object-contain" />
              <div>
                <p className="text-xl font-bold">{t("tallaby")}</p>
                <p className="text-xs text-neutral-600" dir="ltr">
                  tallaby.com
                </p>
              </div>
            </div>
            <div className="text-end">
              <p className="text-2xl font-extrabold">{t("title")}</p>
              <p className="font-semibold">
                <bdi>{number}</bdi>
              </p>
              <p className="text-neutral-600">{invoiceDate(invoice.createdAt, locale)}</p>
            </div>
          </header>

          <section>
            <h2 className="mb-1 text-xs font-bold text-neutral-500">{t("billedTo")}</h2>
            <p className="font-semibold">{companyName || party.businessName}</p>
            {address && <p className="whitespace-pre-wrap">{address}</p>}
            {taxNumber && (
              <p>
                {t("taxNumber")}: <bdi>{taxNumber}</bdi>
              </p>
            )}
            {party.email && (
              <p>
                <bdi>{party.email}</bdi>
              </p>
            )}
          </section>

          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-black text-xs">
                <th className="py-1.5 text-start font-bold">{t("item")}</th>
                <th className="py-1.5 text-end font-bold">{t("amount")}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-neutral-300 align-top">
                <td className="py-2.5 pe-4">
                  <p className="font-semibold">{item.name}</p>
                  {item.period && <p className="text-neutral-600">{item.period}</p>}
                  {invoice.storeName && <p className="text-neutral-600">{invoice.storeName}</p>}
                </td>
                <td className="py-2.5 text-end tabular-nums">
                  <bdi>{amount}</bdi>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="text-base font-bold">
                <th className="py-3 text-start">{t("total")}</th>
                <td className="py-3 text-end tabular-nums">
                  <bdi>{amount}</bdi>
                </td>
              </tr>
            </tfoot>
          </table>

          <p className="font-semibold">{t(invoice.refunded ? "refunded" : "paid")}</p>
          <p className="mt-auto border-t border-neutral-300 pt-3 text-xs text-neutral-600">{t("notTax")}</p>
        </article>
      </div>
    </div>
  );
}
