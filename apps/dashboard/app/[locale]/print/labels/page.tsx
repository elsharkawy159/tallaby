import type { Metadata } from "next";
import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { appPaths, getApp } from "@workspace/apps";
import { and, db, eq, stores } from "@workspace/db";
import { formatPricePlain, parseStoreCurrency } from "@workspace/lib";
import { redirect } from "@/i18n/navigation";
import { code128Bars } from "@/lib/barcode/code128.lib";
import { isAccessError, type StoreAccessContext } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import {
  LABEL_PADDING,
  barcodeWidth,
  isUuid,
  labelPages,
  labelSize,
  parseLabelLines,
  parseLabelParts,
  parseLabelSize,
  printLabelsHref,
  type LabelPart,
  type LabelSizeId,
} from "@/lib/labels/labels.lib";
import { loadLabels, type LabelItem } from "@/lib/labels/labels.query";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { PrintToolbar } from "../orders/print-toolbar.client";
import { PRINT_CSS } from "../print-css";

// Print view: the whole sheet renders at once before printing; blocking is intended.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("labelPrinter");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** Product labels (ROADMAP.md F-208). The store is checked here, and the loader reads only its products. */
export default async function PrintLabelsPage({
  searchParams,
}: {
  searchParams: Promise<Record<"store" | "items" | "size" | "show" | "lang" | "print", string | string[] | undefined>>;
}) {
  const [params, dashboardLocale] = await Promise.all([searchParams, getLocale()]);
  let access: StoreAccessContext;
  try {
    if (!isUuid(params.store)) return redirect({ href: "/", locale: dashboardLocale });
    access = await requireStoreOrStaff(params.store, "products.view");
  } catch (error) {
    if (isAccessError(error)) return redirect({ href: "/", locale: dashboardLocale });
    throw error;
  }

  const locale = params.lang === "ar" || params.lang === "en" ? params.lang : dashboardLocale === "en" ? "en" : "ar";
  // Typed loosely: inferring keys from the whole messages file is too heavy for tsc.
  const messages = (locale === "en" ? en : ar) as AbstractIntlMessages;
  const t = createTranslator({ locale, messages, namespace: "labelPrinter" }) as unknown as (key: string, values?: Record<string, number>) => string;

  const [size, parts, lines] = [parseLabelSize(params.size), parseLabelParts(params.show), parseLabelLines(params.items)];
  const [labels, [row]] = await Promise.all([
    loadLabels(access, locale, lines),
    db.select({ settings: stores.settings }).from(stores).where(and(eq(stores.id, access.store.id), eq(stores.sellerId, access.seller.sellerId))),
  ]);
  const pages = labelPages(labels, size);
  const { width, height, sheet } = labelSize(size);
  const currency = parseStoreCurrency(row?.settings).label;

  return (
    <div className="min-h-screen bg-muted print:bg-white" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <style>{`${PRINT_CSS}\n@page { size: ${sheet ? "A4" : `${width}mm ${height}mm`}; margin: 0; }`}</style>
      <PrintToolbar
        autoPrint={params.print === "1" && pages.length > 0}
        title={`${t("title")} · ${t("labelsCount", { count: labels.reduce((sum, label) => sum + label.quantity, 0) })}`}
        printLabel={t("print")}
        closeLabel={t("close")}
        closeHref={appPaths.settings(access.store.id, getApp("label_printer")!)}
        languages={(["ar", "en"] as const).map((language) => ({
          href: printLabelsHref({ storeId: access.store.id, lines, size, parts, language }),
          label: language === "ar" ? "عربي" : "English",
          active: language === locale,
        }))}
      />
      {pages.length === 0 ? (
        <p className="mx-auto max-w-md px-4 py-16 text-center font-semibold">{t("nothingToPrint")}</p>
      ) : (
        <div className="overflow-x-auto pb-8 print:overflow-visible print:p-0">
          {pages.map((page, index) => (
            <div
              key={index}
              className="print-sheet overflow-hidden"
              style={
                sheet
                  ? {
                      width: "210mm",
                      height: "297mm",
                      padding: `${sheet.marginY}mm ${sheet.marginX}mm`,
                      display: "grid",
                      gridTemplateColumns: `repeat(${sheet.columns}, ${width}mm)`,
                      gridAutoRows: `${height}mm`,
                      columnGap: `${sheet.gapX}mm`,
                      alignContent: "start",
                    }
                  : { width: `${width}mm`, height: `${height}mm` }
              }
            >
              {page.map((item, i) => (
                <Label key={i} item={item} size={size} parts={parts} price={formatPricePlain(item.price, locale, currency)} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Label({ item, size, parts, price }: { item: LabelItem; size: LabelSizeId; parts: readonly LabelPart[]; price: string }) {
  const { width, height } = labelSize(size);
  const codeWidth = barcodeWidth(item.code, size);
  const bars = codeWidth && item.code ? code128Bars(item.code) : null;
  // Text follows the label: small on a 21 mm sticker, larger on a 50 mm one.
  const text = Math.min(height * 0.12, 4);
  return (
    <div
      className="flex flex-col items-center justify-center overflow-hidden text-center leading-tight"
      style={{ width: `${width}mm`, height: `${height}mm`, padding: `${LABEL_PADDING}mm`, gap: `${height * 0.03}mm`, fontSize: `${text}mm` }}
    >
      {parts.includes("name") && (
        <div className="w-full shrink-0">
          <p className="truncate font-semibold" dir="auto">{item.title}</p>
          {item.option && <p className="truncate" dir="auto">{item.option}</p>}
        </div>
      )}
      {parts.includes("price") && <p className="shrink-0 font-bold" style={{ fontSize: `${text * 1.3}mm` }}>{price}</p>}
      {parts.includes("barcode") && item.code && (
        <div className="flex min-h-0 w-full flex-col items-center" dir="ltr">
          {bars && (
            <svg
              role="img"
              aria-label={item.code}
              className="min-h-0 shrink"
              style={{ width: `${codeWidth}mm`, height: `${height * 0.32}mm` }}
              viewBox={`0 0 ${bars.width} 10`}
              preserveAspectRatio="none"
              shapeRendering="crispEdges"
            >
              {bars.bars.map((bar) => <rect key={bar.x} x={bar.x} y={0} width={bar.w} height={10} fill="#000" />)}
            </svg>
          )}
          <p className="w-full truncate" style={{ fontSize: `${text * 0.8}mm` }}>{item.code}</p>
        </div>
      )}
    </div>
  );
}
