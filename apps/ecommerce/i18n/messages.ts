import type { Messages } from "./merge-messages.lib";

/** This app's strings. tallaby.com's are in apps/marketing/messages/marketing. */
export async function loadBaseMessages(locale: string): Promise<Messages> {
  return (await import(`../messages/${locale}.json`)).default as Messages;
}
