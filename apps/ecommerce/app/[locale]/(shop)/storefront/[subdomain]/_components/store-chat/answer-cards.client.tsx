"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import { formatPriceMarked } from "@workspace/lib";
import type { ChatReply, ProductCard } from "@workspace/chat-agent/types";
import { PriceText } from "@/components/storefront/price-text";
import { Link } from "@/i18n/navigation";
import { useCurrencyLabel } from "@/lib/currency-label.client";
import type { ChatContact } from "@/lib/store-chat/store-chat.server";
import type { ChatText } from "./texts.lib";

/** Prices, stock and delivery: always drawn here from the store's data, never written by the AI. */

const CARD = "rounded-xl border border-(--s-line) bg-(--s-surface)";

function Price({ value, locale }: { value: number; locale: string }) {
  const label = useCurrencyLabel();
  return <PriceText locale={locale}>{formatPriceMarked(value, locale, label)}</PriceText>;
}

export function ProductCards({ products, locale, t, onOpen }: { products: ProductCard[]; locale: string; t: ChatText; onOpen: () => void }) {
  if (!products.length) return null;
  return (
    <ul className="flex w-72 max-w-full flex-col gap-2">
      {products.map((product) => (
        <li key={product.id}>
          <Link href={product.path} onClick={onOpen} className={`${CARD} flex items-center gap-3 p-2 transition-colors hover:border-(--s-primary) focus-visible:outline-2 focus-visible:outline-(--s-primary)`}>
            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-(--sf-shelf)">{product.image && <Image src={product.image} alt="" fill sizes="64px" className="object-cover" />}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="line-clamp-2 pb-0.5 text-sm leading-normal font-semibold">{product.title}</span>
              <span className="flex flex-wrap items-baseline gap-x-2 text-sm tabular-nums">
                {product.price !== null && (
                  <span className="font-bold">
                    <Price value={product.price} locale={locale} />
                  </span>
                )}
                {product.listPrice !== null && (
                  <s className="text-xs text-(--s-muted)">
                    <span className="sr-only">{t("before")} </span>
                    <Price value={product.listPrice} locale={locale} />
                  </s>
                )}
              </span>
              <span className="truncate text-xs text-(--s-muted)">{product.available ? product.options.join(t("comma")) || t("inStock") : product.preorder ? t("preorder") : t("soldOut")}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function DeliveryCard({ delivery, locale, t }: { delivery: Extract<ChatReply, { kind: "ai" }>["delivery"]; locale: string; t: ChatText }) {
  const area = delivery?.area;
  if (!area) return null;
  const { daysMin, daysMax, freeOver } = area;
  return (
    <div className={`${CARD} flex w-72 max-w-full gap-3 p-3 text-sm`}>
      <Truck className="mt-0.5 size-4 shrink-0 text-(--s-muted)" aria-hidden />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="font-semibold">{t("deliveryTo", { place: area.name })}</p>
        <p className="font-bold tabular-nums">{area.price === 0 ? t("free") : <Price value={area.price} locale={locale} />}</p>
        {daysMax !== null && <p className="text-xs text-(--s-muted)">{daysMin === null || daysMin === daysMax ? t("days", { count: daysMax }) : t("daysRange", { from: daysMin, to: daysMax })}</p>}
        {freeOver !== null && freeOver > 0 && area.price > 0 && (
          <p className="text-xs text-(--s-muted)">
            {t("freeOver")} <Price value={freeOver} locale={locale} />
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
