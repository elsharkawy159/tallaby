import { isPaymentSettled } from "@/app/[locale]/(main)/orders/order-flow.lib";
import { formatDateTime, formatMoney, moneyDir } from "@/lib/i18n/format";
import { invoiceExtra, pickingList } from "./print-orders.lib";
import { OrderBarcode } from "./order-barcode";
import type { PrintOrder, PrintSender } from "./print-orders.types";
import { describeCustomerInputs, parseCustomerInputsSnapshot } from "@workspace/lib/products/customer-fields";
import { answerText } from "@workspace/lib/orders/checkout-answers";
import { parseBundleSnapshot } from "@workspace/lib/products/bundles";

/** A translator for the `orders` namespace (createTranslator), in the printout's language. */
export type PrintT = {
  (key: string, values?: Record<string, string | number>): string;
  has: (key: string) => boolean;
};

type DocProps = { order: PrintOrder; t: PrintT; locale: "ar" | "en" };

/** A bundle line's items as sold (0188, F-07f): units to pack for the whole line. */
function PrintBundleItems({ value, lineQuantity, t }: { value: unknown; lineQuantity: number; t: PrintT }) {
  const items = parseBundleSnapshot(value);
  if (!items) return null;
  return (
    <div className="mt-0.5 text-xs text-neutral-800">
      <p className="text-neutral-600">{t("details.bundleIncludes")}</p>
      <ul>
        {items.map((item) => (
          <li key={`${item.productId}:${item.variantId ?? ""}`} className="break-words" dir="auto">
            <span className="font-semibold tabular-nums">{item.quantity * lineQuantity}×</span> {item.name}
            {item.variantName && <span className="text-neutral-600"> · {item.variantName}</span>}
            {item.sku && <span className="text-neutral-500"> · {t("print.sku", { sku: item.sku })}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A line's customer requirements (F-91) as plain text: "Name: Omar", photos as "2 photos attached". */
function PrintCustomerInputs({ value, t, locale }: { value: unknown; t: PrintT; locale: "ar" | "en" }) {
  const rows = describeCustomerInputs(parseCustomerInputsSnapshot(value), locale, (count) => t("customerInputs.photos", { count }));
  if (!rows.length) return null;
  return (
    <ul className="mt-0.5 text-xs text-neutral-800">
      {rows.map((row, index) => (
        <li key={index} className="break-words whitespace-pre-wrap" dir="auto">
          <span className="text-neutral-600">{row.label}:</span> <span className="font-semibold">{row.value}</span>
        </li>
      ))}
    </ul>
  );
}

function paymentLabel(order: PrintOrder, t: PrintT) {
  const key = `details.paymentMethods.${order.paymentMethod}`;
  return order.paymentMethod ? (t.has(key) ? t(key) : order.paymentMethod.replace(/_/g, " ")) : "—";
}

function SenderBlock({ sender, compact = false }: { sender: PrintSender; compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {sender.logoUrl && (
        // A plain <img>: the print dialog waits for it, and next/image would lazy-load it.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={sender.logoUrl}
          alt=""
          className={compact ? "size-9 shrink-0 rounded object-contain" : "size-14 shrink-0 rounded-md object-contain"}
        />
      )}
      <div className="min-w-0">
        <p className={compact ? "truncate text-sm font-bold" : "truncate text-xl font-bold"}>{sender.name}</p>
        {!compact && (sender.website || sender.phone) && (
          <p className="text-xs text-neutral-600">
            {sender.website && <span dir="ltr">{sender.website}</span>}
            {sender.website && sender.phone && " · "}
            {sender.phone && <span dir="ltr">{sender.phone}</span>}
          </p>
        )}
      </div>
    </div>
  );
}

function AddressBlock({ order, t, large = false }: { order: PrintOrder; t: PrintT; large?: boolean }) {
  const name = order.address?.fullName || order.customerName;
  const phone = order.address?.phone || order.customerPhone;
  return (
    <div className="space-y-0.5">
      {name && <p className={large ? "text-base font-bold" : "font-semibold"}>{name}</p>}
      {phone && (
        <p className={large ? "text-lg font-bold tracking-wide" : "font-medium"} dir="ltr">
          <span className="inline-block">{phone}</span>
        </p>
      )}
      {order.address ? (
        <>
          {order.address.line && <p>{order.address.line}</p>}
          {order.address.area && <p>{order.address.area}</p>}
        </>
      ) : (
        <p className="text-neutral-500">{t("print.noAddress")}</p>
      )}
    </div>
  );
}

function CollectBox({ order, t, locale, large = false }: DocProps & { large?: boolean }) {
  return (
    <div className="rounded-md border-2 border-black px-3 py-2 text-center">
      {order.collect ? (
        <>
          <p className="text-xs font-semibold">{t(order.pickup ? "print.collectPickup" : "print.collect")}</p>
          <p className={large ? "text-2xl font-extrabold tabular-nums" : "text-xl font-extrabold tabular-nums"} dir={moneyDir(locale, order)}>
            {formatMoney(order.collect, locale, order)}
          </p>
        </>
      ) : (
        <p className="text-sm font-bold">{t("print.nothingToCollect")}</p>
      )}
    </div>
  );
}

function Notes({ order, t, locale }: DocProps) {
  const notes = [
    ...(order.answers ?? []).map((answer) => [answer.label, answerText(answer, locale)]),
    order.address?.instructions ? [t("print.instructions"), order.address.instructions] : null,
    order.notes ? [t("print.note"), order.notes] : null,
    order.giftMessage ? [t("print.giftMessage"), order.giftMessage] : null,
  ].filter((n): n is [string, string] => Boolean(n));
  if (notes.length === 0) return null;
  return (
    <div className="space-y-1 rounded-md border border-neutral-300 p-2 text-xs">
      {notes.map(([label, text], index) => (
        <p key={index} className="whitespace-pre-wrap">
          <span className="font-semibold">{label}: </span>
          {text}
        </p>
      ))}
    </div>
  );
}

function TotalRow({ label, value, dir, strong = false }: { label: string; value: string; dir: "ltr" | undefined; strong?: boolean }) {
  return (
    <div className={strong ? "flex justify-between gap-6 border-t border-black pt-1.5 text-base font-bold" : "flex justify-between gap-6"}>
      <span>{label}</span>
      <span className="tabular-nums" dir={dir}>
        {value}
      </span>
    </div>
  );
}

/** A4 invoice: sender, customer, every line with prices, totals and the door amount. */
export function InvoiceDocument({ order, t, locale }: DocProps) {
  const money = (value: string) => formatMoney(value, locale, order);
  const discount = Number(order.discountAmount) || 0;
  const extra = invoiceExtra(order);
  return (
    <article className="print-sheet print-sheet-a4 flex flex-col gap-6 text-[13px]">
      <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-4">
        <SenderBlock sender={order.sender} />
        <div className="shrink-0 text-end">
          <p className="text-2xl font-extrabold uppercase">{t("print.invoice")}</p>
          <p className="font-semibold">{t("print.order", { number: order.orderNumber })}</p>
          <p className="text-neutral-600">{formatDateTime(order.createdAt, locale)}</p>
          <div dir="ltr" className="mt-2 flex justify-end">
            <OrderBarcode orderNumber={order.orderNumber} height={36} module={1.25} />
          </div>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-1 text-xs font-bold uppercase text-neutral-500">{t(order.pickup ? "print.pickupFrom" : "print.shipTo")}</h2>
          <AddressBlock order={order} t={t} />
        </div>
        <div>
          <h2 className="mb-1 text-xs font-bold uppercase text-neutral-500">{t("print.payment")}</h2>
          <p className="font-semibold">{paymentLabel(order, t)}</p>
          {isPaymentSettled(order.paymentStatus) && <p>{t("print.paid")}</p>}
        </div>
      </section>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-black text-start text-xs uppercase">
            <th className="py-1.5 text-start font-bold">{t("print.item")}</th>
            <th className="w-14 py-1.5 text-center font-bold">{t("print.qty")}</th>
            <th className="w-28 py-1.5 text-end font-bold">{t("print.price")}</th>
            <th className="w-28 py-1.5 text-end font-bold">{t("print.total")}</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line) => (
            <tr key={line.id} className="break-inside-avoid border-b border-neutral-300 align-top">
              <td className="py-2 pe-3">
                <p className="font-medium">{line.productName}</p>
                {(line.variantName || line.sku) && (
                  <p className="text-xs text-neutral-600">
                    {line.variantName}
                    {line.variantName && line.sku && " · "}
                    {line.sku && t("print.sku", { sku: line.sku })}
                  </p>
                )}
                <PrintBundleItems value={line.bundleItems} lineQuantity={line.quantity} t={t} />
                <PrintCustomerInputs value={line.customerInputs} t={t} locale={locale} />
              </td>
              <td className="py-2 text-center tabular-nums">{line.quantity}</td>
              <td className="py-2 text-end tabular-nums" dir={moneyDir(locale, order)}>
                {money(line.price)}
              </td>
              <td className="py-2 text-end font-medium tabular-nums" dir={moneyDir(locale, order)}>
                {money(line.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="flex items-start justify-between gap-6">
        <div className="max-w-[55%] flex-1 space-y-3">
          <Notes order={order} t={t} locale={locale} />
          {!order.wholeOrder && <p className="text-xs text-neutral-600">{t("print.partialNote")}</p>}
        </div>
        <div className="w-64 shrink-0 space-y-1.5">
          {order.wholeOrder ? (
            <>
              <TotalRow label={t("print.subtotal")} value={money(order.subtotal)} dir={moneyDir(locale, order)} />
              <TotalRow label={t("print.shipping")} value={money(order.shippingCost)} dir={moneyDir(locale, order)} />
              {discount > 0 && <TotalRow label={t("print.discount")} value={`- ${money(order.discountAmount)}`} dir={moneyDir(locale, order)} />}
              {extra && <TotalRow label={t("print.extra")} value={money(extra)} dir={moneyDir(locale, order)} />}
              <TotalRow label={t("print.orderTotal")} value={money(order.totalAmount)} dir={moneyDir(locale, order)} strong />
              <div className="pt-2">
                <CollectBox order={order} t={t} locale={locale} />
              </div>
            </>
          ) : (
            <TotalRow label={t("print.yourItems")} value={money(order.linesTotal)} dir={moneyDir(locale, order)} strong />
          )}
        </div>
      </section>

      <footer className="mt-auto border-t border-neutral-300 pt-3 text-center text-xs text-neutral-600">
        {t("print.thanks")}
      </footer>
    </article>
  );
}

/** A6 packing slip: who it goes to, what is inside, and what to collect. No prices. */
export function SlipDocument({ order, t, locale }: DocProps) {
  return (
    <article className="print-sheet print-sheet-a6 flex flex-col gap-2.5 text-[11px] leading-snug">
      <header className="flex items-center justify-between gap-2 border-b-2 border-black pb-2">
        <SenderBlock sender={order.sender} compact />
        <div className="shrink-0 text-end">
          <p className="text-sm font-extrabold" dir="ltr">
            #{order.orderNumber}
          </p>
          <p className="text-[10px] text-neutral-600">{formatDateTime(order.createdAt, locale)}</p>
        </div>
      </header>

      <div dir="ltr" className="flex justify-center">
        <OrderBarcode orderNumber={order.orderNumber} height={38} module={1.5} />
      </div>

      <section>
        <h2 className="text-[10px] font-bold uppercase text-neutral-500">{t(order.pickup ? "print.pickupFrom" : "print.shipTo")}</h2>
        <AddressBlock order={order} t={t} large />
      </section>

      {order.wholeOrder && <CollectBox order={order} t={t} locale={locale} large />}

      <section className="min-h-0 flex-1">
        <h2 className="mb-1 text-[10px] font-bold uppercase text-neutral-500">
          {t("print.items", { count: order.itemCount })}
        </h2>
        <ul className="space-y-1">
          {order.lines.map((line) => (
            <li key={line.id} className="flex gap-2 border-b border-dashed border-neutral-300 pb-1">
              <span className="w-7 shrink-0 font-bold tabular-nums">{line.quantity}×</span>
              <span className="min-w-0">
                <span className="font-medium">{line.productName}</span>
                {line.variantName && <span className="text-neutral-600"> · {line.variantName}</span>}
                {line.sku && <span className="block text-[10px] text-neutral-500">{t("print.sku", { sku: line.sku })}</span>}
                <PrintBundleItems value={line.bundleItems} lineQuantity={line.quantity} t={t} />
                <PrintCustomerInputs value={line.customerInputs} t={t} locale={locale} />
              </span>
            </li>
          ))}
        </ul>
      </section>

      <Notes order={order} t={t} locale={locale} />
    </article>
  );
}

/**
 * A4 picking list for all the printed orders (ROADMAP.md F-04d): each product
 * and variant once with the total to take off the shelf, a box to tick, and
 * the orders it goes into.
 */
export function PickingDocument({ orders, t, locale }: { orders: PrintOrder[]; t: PrintT; locale: "ar" | "en" }) {
  const rows = pickingList(orders, locale);
  const units = rows.reduce((n, r) => n + r.quantity, 0);
  const senders = new Set(orders.map((o) => o.sender.name));
  const sender = senders.size === 1 ? orders[0]!.sender : null;
  return (
    <article className="print-sheet print-sheet-a4 flex flex-col gap-5 text-[13px]">
      <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-4">
        {sender ? <SenderBlock sender={sender} /> : <span />}
        <div className="shrink-0 text-end">
          <p className="text-2xl font-extrabold uppercase">{t("print.picking")}</p>
          <p className="font-semibold">
            {t("print.ordersCount", { count: orders.length })} · {t("print.unitsCount", { count: units })}
          </p>
          <p className="text-neutral-600">{t("print.printedAt", { date: formatDateTime(new Date().toISOString(), locale) })}</p>
        </div>
      </header>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-black text-xs uppercase">
            <th className="w-8 py-1.5" aria-label={t("print.picked")} />
            <th className="py-1.5 text-start font-bold">{t("print.item")}</th>
            <th className="w-16 py-1.5 text-center font-bold">{t("print.qty")}</th>
            <th className="w-[38%] py-1.5 text-start font-bold">{t("print.inOrders")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="break-inside-avoid border-b border-neutral-300 align-top">
              <td className="py-2">
                <span className="mt-0.5 block size-4 rounded-sm border-2 border-black" />
              </td>
              <td className="py-2 pe-3">
                <p className="font-medium">{row.productName}</p>
                {(row.variantName || row.sku) && (
                  <p className="text-xs text-neutral-600">
                    {row.variantName}
                    {row.variantName && row.sku && " · "}
                    {row.sku && t("print.sku", { sku: row.sku })}
                  </p>
                )}
                <PrintCustomerInputs value={row.customerInputs} t={t} locale={locale} />
              </td>
              <td className="py-2 text-center text-lg font-extrabold tabular-nums">{row.quantity}</td>
              <td className="py-2 text-xs leading-relaxed text-neutral-700">
                {row.orderNumbers.map((n) => (
                  <span key={n} className="me-2 inline-block" dir="ltr">
                    #{n}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="mt-auto border-t border-neutral-300 pt-3 text-xs text-neutral-600">
        <p className="mb-1 font-semibold text-black">{t("print.includedOrders")}</p>
        <p className="leading-relaxed">
          {orders.map((o) => `#${o.orderNumber} ${o.address?.fullName || o.customerName}`.trim()).join(" · ")}
        </p>
      </footer>
    </article>
  );
}
