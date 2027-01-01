"use client";

import Image from "next/image";
import { useLocale } from "next-intl";
import { formatPriceMarked } from "@workspace/lib";
import type { ChatParts } from "@workspace/store-chat-ui";
import { ChatWindow, type ChatWindowProps } from "@workspace/store-chat-ui/window";
import { PriceText } from "@/components/storefront/price-text";
import { Link } from "@/i18n/navigation";
import { useCurrencyLabel } from "@/lib/currency-label.client";

/** A price the way the rest of the store writes it: its currency is the store's, whatever the card says. */
function Price({ value }: { value: number }) {
  const locale = useLocale();
  const label = useCurrencyLabel();
  return <PriceText locale={locale}>{formatPriceMarked(value, locale, label)}</PriceText>;
}

const PARTS: ChatParts = {
  Link,
  Photo: ({ src }) => <Image src={src} alt="" fill sizes="64px" className="object-cover" />,
  Price,
  ordersPath: "/orders",
};

/** The shared chat window with this app's links, photos and prices. */
export default function ChatPanel(props: Omit<ChatWindowProps, "route" | "locale" | "parts">) {
  return <ChatWindow {...props} route="/api/store-chat" locale={useLocale()} parts={PARTS} />;
}
