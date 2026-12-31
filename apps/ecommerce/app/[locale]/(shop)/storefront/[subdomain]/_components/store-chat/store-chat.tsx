import { getTranslations } from "next-intl/server";
import type { StoreWhatsAppButtonSettings } from "@workspace/lib/stores/whatsapp-button";
import { inkOnColor } from "@workspace/store-sections/palette";
import type { LauncherSettings } from "@/lib/store-chat/launcher.server";
import { launcherPlace, type LauncherPlace } from "@/lib/store-chat/launcher-place.lib";
import { StoreChatLauncher } from "./launcher.client";

const css = ({ side, phone, desktop, popupPhone, popupDesktop }: LauncherPlace) => `
.sf-chat{position:fixed;z-index:46;${side}:16px;bottom:calc(${phone}px + env(safe-area-inset-bottom));display:grid;place-items:center;width:56px;height:56px;border:0;border-radius:999px;cursor:pointer;background:var(--sf-chat-bg);color:var(--sf-chat-ink);box-shadow:0 8px 24px rgb(0 0 0/.18);-webkit-tap-highlight-color:transparent;transition:transform .2s ease}
.sf-chat:focus-visible{outline:3px solid var(--sf-ink);outline-offset:3px}
.sf-chat svg{width:26px;height:26px}
.sf-chat[aria-busy=true] svg{opacity:.5}
@media (hover:hover){.sf-chat:hover{transform:translateY(-2px)}}
@media (prefers-reduced-motion:reduce){.sf-chat{transition:none}.sf-chat:hover{transform:none}}
@media (max-width:767px){body:has(.sf-chat) [data-sales-popup]{bottom:calc(${popupPhone}px + env(safe-area-inset-bottom))}}
@media (min-width:768px){.sf-chat{${side}:24px;bottom:calc(${desktop}px + env(safe-area-inset-bottom))}body:has(.sf-chat) [data-sales-popup]:dir(${side === "right" ? "rtl" : "ltr"}){bottom:calc(${popupDesktop}px + env(safe-area-inset-bottom))}}`;

/** Tallaby Chat's button with its place and colours worked out on the server. `whatsapp`: the WhatsApp button's settings while it shows. */
export async function StoreChat({ launcher, whatsapp }: { launcher: LauncherSettings; whatsapp: StoreWhatsAppButtonSettings | null }) {
  const t = await getTranslations("storeChat");
  const { color, side, pages } = launcher;
  const colors = color ? { background: color, ink: inkOnColor(color) } : { background: "var(--sf-brand)", ink: "var(--sf-brand-ink)" };
  const place = launcherPlace(side, whatsapp);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css(place) }} />
      <StoreChatLauncher pages={pages} place={place} colors={colors} labels={{ open: t("open"), close: t("close"), failed: t("loadFailed") }} />
    </>
  );
}
