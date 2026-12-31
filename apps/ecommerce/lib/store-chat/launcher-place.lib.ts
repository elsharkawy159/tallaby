import type { ChatSettings } from "@workspace/chat-agent/settings";
import { WHATSAPP_BUTTON_SIZE_PX, type StoreWhatsAppButtonSettings } from "@workspace/lib/stores/whatsapp-button";

/** The chat button's size, and its usual place: on phones above the bottom navigation and the cart bar. */
export const LAUNCHER_PX = 56;
const PHONE = 88;
const DESKTOP = 24;
const GAP = 12;

export type LauncherPlace = {
  side: "left" | "right";
  /** Pixels from the bottom of the screen. */
  phone: number;
  desktop: number;
  /** Where the sales pop-up goes, above the buttons it would cover. */
  popupPhone: number;
  popupDesktop: number;
};

type WhatsApp = Pick<StoreWhatsAppButtonSettings, "position" | "devices" | "size" | "offsetMobile" | "offsetDesktop">;

/** On the WhatsApp button's side the chat button goes above it, so neither covers the other. */
export function launcherPlace(side: ChatSettings["side"], whatsapp: WhatsApp | null): LauncherPlace {
  const top = (device: "phone" | "desktop") => {
    if (!whatsapp || whatsapp.devices === (device === "phone" ? "desktop" : "mobile")) return 0;
    return (device === "phone" ? whatsapp.offsetMobile : whatsapp.offsetDesktop) + WHATSAPP_BUTTON_SIZE_PX[whatsapp.size] + GAP;
  };
  const sameSide = whatsapp?.position === side;
  const phone = sameSide ? Math.max(PHONE, top("phone")) : PHONE;
  const desktop = sameSide ? Math.max(DESKTOP, top("desktop")) : DESKTOP;
  return {
    side,
    phone,
    desktop,
    // On phones the pop-up is as wide as the screen, so it clears both buttons.
    popupPhone: Math.max(phone + LAUNCHER_PX + GAP, top("phone")),
    popupDesktop: desktop + LAUNCHER_PX + GAP,
  };
}
