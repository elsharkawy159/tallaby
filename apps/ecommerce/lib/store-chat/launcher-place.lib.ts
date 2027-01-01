import type { ChatSettings } from "@workspace/chat-agent/settings";
import { BUTTON_RADIUS } from "@workspace/store-chat-ui/look";
import { WHATSAPP_BUTTON_SIZE_PX, type StoreWhatsAppButtonSettings } from "@workspace/lib/stores/whatsapp-button";

/** The chat button's size, and its usual place: on phones above the bottom navigation and the cart bar. */
const LAUNCHER = 56;
const PHONE = 88;
const DESKTOP = 24;
const GAP = 12;
/** Above a product page's buy bar: up to 108 px high (sold out, three lines on a narrow phone) and 79 px up on the plain store's phone page, on the bottom edge of a themed one. */
const PHONE_OVER_BUY_BAR = 79 + 108 + GAP;
const DESKTOP_OVER_BUY_BAR = 88;

export type LauncherPlace = {
  side: "left" | "right";
  /** Pixels from the bottom of the screen. */
  phone: number;
  desktop: number;
  /** The first free place above the WhatsApp button on phones, where the sales pop-up is as wide as the screen. */
  overWhatsApp: number;
};

type WhatsApp = Pick<StoreWhatsAppButtonSettings, "position" | "devices" | "size" | "offsetMobile" | "offsetDesktop">;

/** On the WhatsApp button's side the chat button goes above it, so neither covers the other. */
export function launcherPlace(side: ChatSettings["side"], whatsapp: WhatsApp | null): LauncherPlace {
  const over = (device: "phone" | "desktop") => {
    if (!whatsapp || whatsapp.devices === (device === "phone" ? "desktop" : "mobile")) return 0;
    return (device === "phone" ? whatsapp.offsetMobile : whatsapp.offsetDesktop) + WHATSAPP_BUTTON_SIZE_PX[whatsapp.size] + GAP;
  };
  const sameSide = whatsapp?.position === side;
  return {
    side,
    phone: sameSide ? Math.max(PHONE, over("phone")) : PHONE,
    desktop: sameSide ? Math.max(DESKTOP, over("desktop")) : DESKTOP,
    overWhatsApp: over("phone"),
  };
}

/** Only what the seller's choices change: with a text the button is as wide as it, on a narrow phone too. */
function lookCss({ shape, text }: { shape: ChatSettings["shape"]; text: boolean }): string[] {
  return [
    ...(shape === "round" ? [] : [`.sf-chat{border-radius:${BUTTON_RADIUS[shape]}}`]),
    `.sf-chat{overflow:hidden}.sf-chat img{${text ? "width:32px;height:32px;border-radius:999px" : "width:100%;height:100%"};object-fit:cover}`,
    ...(text ? [".sf-chat{display:flex;align-items:center;gap:10px;width:auto;max-width:calc(100vw - 104px);padding-inline:18px 20px;font-size:15px;font-weight:700;white-space:nowrap}.sf-chat svg{flex-shrink:0}.sf-chat span{overflow:hidden;text-overflow:ellipsis;line-height:1.6}"] : []),
  ];
}

/**
 * The button's styles. `--sf-chat-bottom` is its height above the bottom edge:
 * the button, the chat window and the sales pop-up follow it, and it rises on a
 * page with a docked buy bar, which nothing here may cover.
 */
export function launcherCss({ side, phone, desktop, overWhatsApp }: LauncherPlace, look: { shape: ChatSettings["shape"]; text: boolean } = { shape: "round", text: false }): string {
  const safe = "env(safe-area-inset-bottom)";
  const popup = `calc(var(--sf-chat-bottom) + ${LAUNCHER + GAP}px`;
  return [
    `.sf-chat{position:fixed;z-index:46;${side}:16px;bottom:calc(var(--sf-chat-bottom) + ${safe});display:grid;place-items:center;width:${LAUNCHER}px;height:${LAUNCHER}px;border:0;border-radius:999px;cursor:pointer;background:var(--sf-chat-bg);color:var(--sf-chat-ink);box-shadow:0 8px 24px rgb(0 0 0/.18);-webkit-tap-highlight-color:transparent;transition:transform .2s ease}`,
    ".sf-chat:focus-visible{outline:3px solid var(--sf-ink);outline-offset:3px}",
    ".sf-chat svg{width:26px;height:26px}",
    ...lookCss(look),
    "@media (hover:hover){.sf-chat:hover{transform:translateY(-2px)}}",
    "@media (prefers-reduced-motion:reduce){.sf-chat{transition:none}.sf-chat:hover{transform:none}}",
    `@media (max-width:767px){body:has(.sf-chat){--sf-chat-bottom:${phone}px}body:has(.sf-chat):has([data-docked-buy]){--sf-chat-bottom:${Math.max(phone, PHONE_OVER_BUY_BAR)}px}`,
    `body:has(.sf-chat) [data-sales-popup]{bottom:max(${popup} + ${safe}),calc(${overWhatsApp}px + ${safe}))}}`,
    `@media (min-width:768px){.sf-chat{${side}:24px}body:has(.sf-chat){--sf-chat-bottom:${desktop}px}body:has(.sf-chat):has([data-sf-buy-bar=always]){--sf-chat-bottom:${Math.max(desktop, DESKTOP_OVER_BUY_BAR)}px}`,
    `body:has(.sf-chat) [data-sales-popup]:dir(${side === "right" ? "rtl" : "ltr"}){bottom:${popup} + ${safe})}}`,
  ].join("\n");
}
