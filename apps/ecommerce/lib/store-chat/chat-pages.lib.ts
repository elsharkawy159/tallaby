import type { ChatSettings } from "@workspace/chat-agent/settings";
import { salesPopupPageKind } from "@workspace/lib/stores/sales-popup";

/** Never on the cart, checkout, orders, account or sign-in pages, whatever the seller chose. */
export function chatShowsOn(pages: ChatSettings["pages"], pathname: string | null | undefined): boolean {
  const kind = salesPopupPageKind(pathname);
  if (!kind) return false;
  if (pages === "home") return kind === "home";
  return pages === "all" || kind === "product" || kind === "catalog";
}
