"use client";

import type { ReactNode } from "react";
import { MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import type { ChatReply, ProductCard } from "@workspace/chat-agent/types";
import type { ChatContact, ChatParts } from "../window/opening.types";
import type { ChatText } from "../window/texts.lib";

/** Prices, stock and delivery: always drawn here from the store's data, never written by the AI. */

const CARD = "rounded-xl border border-(--s-line) bg-(--s-surface)";

/** Nothing when the website doesn't say. */
function stockText({ available, preorder, options }: ProductCard, t: ChatText): string {
  if (available === null) return "";
  if (!available) return t(preorder ? "preorder" : "soldOut");
  return options.join(t("comma")) || t("inStock");
}

/** "2027-01-09" as 9/1/2027. */
const dayText = (day: string) => day.split("-").map(Number).reverse().join("/");

export function ProductCards({ products, parts: { Link, Photo, Price }, t, onOpen }: { products: ProductCard[]; parts: ChatParts; t: ChatText; onOpen: () => void }) {
  if (!products.length) return null;
  return (
    <ul className="flex w-72 max-w-full flex-col gap-2">
      {products.map((product) => (
        <li key={product.id}>
          <Link href={product.path} onClick={onOpen} className={`${CARD} flex items-center gap-3 p-2 transition-colors hover:border-(--s-primary) focus-visible:outline-2 focus-visible:outline-(--s-primary)`}>
            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-(--s-shelf)">{product.image && <Photo src={product.image} />}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="line-clamp-2 pb-0.5 text-sm leading-normal font-semibold">{product.title}</span>
              <span className="flex flex-wrap items-baseline gap-x-2 text-sm tabular-nums">
                {product.price === null ? (
                  <span className="text-xs text-(--s-muted)">{t("priceOnSite")}</span>
                ) : (
                  <span className="font-bold">
                    <Price value={product.price} currency={product.currency} />
                  </span>
                )}
                {product.listPrice !== null && (
                  <s className="text-xs text-(--s-muted)">
                    <span className="sr-only">{t("before")} </span>
                    <Price value={product.listPrice} currency={product.currency} />
                  </s>
                )}
              </span>
              {product.pricedOn && <span className="text-xs text-(--s-muted)">{t("pricedOn", { date: dayText(product.pricedOn) })}</span>}
              <span className="truncate text-xs text-(--s-muted) empty:hidden">{stockText(product, t)}</span>
              <span className="text-xs leading-normal font-semibold underline underline-offset-4">{t("viewProduct")}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function DeliveryCard({ delivery, parts: { Price }, t }: { delivery: Extract<ChatReply, { kind: "ai" }>["delivery"]; parts: ChatParts; t: ChatText }) {
  const area = delivery?.area;
  if (!area) return null;
  const { daysMin, daysMax, freeOver } = area;
  return (
    <div className={`${CARD} flex w-72 max-w-full gap-3 p-3 text-sm`}>
      <Truck className="mt-0.5 size-4 shrink-0 text-(--s-muted)" aria-hidden />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="font-semibold">{t("deliveryTo", { place: area.name })}</p>
        <p className="font-bold tabular-nums">{area.price === 0 ? t("free") : <Price value={area.price} currency={null} />}</p>
        {daysMax !== null && <p className="text-xs text-(--s-muted)">{daysMin === null || daysMin === daysMax ? t("days", { count: daysMax }) : t("daysRange", { from: daysMin, to: daysMax })}</p>}
        {freeOver !== null && freeOver > 0 && area.price > 0 && (
          <p className="text-xs text-(--s-muted)">
            {t("freeOver")} <Price value={freeOver} currency={null} />
          </p>
        )}
        {delivery.estimate && <p className="text-xs text-(--s-muted)">{t("estimate")}</p>}
      </div>
    </div>
  );
}

export function WhatsAppLink({ contact, children }: { contact: ChatContact | null; children: ReactNode }) {
  if (!contact?.whatsapp) return null;
  return (
    <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer" className={`${CARD} flex min-h-11 w-72 max-w-full items-center justify-center gap-2 px-4 text-sm font-semibold text-(--s-ink) hover:border-(--s-primary) focus-visible:outline-2 focus-visible:outline-(--s-primary)`}>
      <MessageCircle className="size-4" aria-hidden />
      {children}
    </a>
  );
}

export function ContactCard({ contact, t }: { contact: ChatContact | null; t: ChatText }) {
  if (!contact) return null;
  return (
    <div className="flex flex-col gap-2">
      {contact.phone && (
        <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="flex min-h-9 items-center gap-2">
          <Phone className="size-4 text-(--s-muted)" aria-hidden />
          <bdi dir="ltr">{contact.phone}</bdi>
        </a>
      )}
      {contact.address && (
        <p className="flex gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-(--s-muted)" aria-hidden />
          {contact.address}
        </p>
      )}
      <WhatsAppLink contact={contact}>{t("whatsapp")}</WhatsAppLink>
    </div>
  );
}
