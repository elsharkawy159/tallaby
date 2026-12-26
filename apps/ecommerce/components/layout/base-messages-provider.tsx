import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { pickMessages } from "@/i18n/client-messages.lib";
import { loadBaseMessages } from "@/i18n/messages";

/**
 * The base strings (messages/<locale>.json) for the client components below.
 * `namespaces`: only these, for a route group whose list is known
 * (i18n/client-messages.lib.ts); without it every string (the section library
 * and the template preview frames).
 */
export async function BaseMessagesProvider({ namespaces, children }: { namespaces?: readonly string[]; children: React.ReactNode }) {
  const messages = await loadBaseMessages(await getLocale());
  return <NextIntlClientProvider messages={namespaces ? pickMessages(messages, namespaces) : messages}>{children}</NextIntlClientProvider>;
}
