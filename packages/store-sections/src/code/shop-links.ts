/**
 * The parts of Liquid's `shop` that the store's own footers draw (ROADMAP
 * F-121): contact links, social links with their icons and the checkout's
 * payment methods, by the same rules as `elements/store-contact.ts` and
 * `elements/store-payments.tsx`. All of it is already public on the store.
 */
import type { RenderContext } from "../core/types";
import { storeContact } from "../elements/store-contact";
import { storePayments } from "../elements/store-payments";
import { getSocialPlatform, phoneDigits } from "../social/platforms";
import { ICON_SHAPES } from "./import/icons.generated";
import { LiquidHtml, type LiquidShop } from "./liquid-objects";

type ShopContext = Pick<RenderContext, "locale"> & { store: Pick<RenderContext["store"], "contact" | "social" | "paymentMethods"> };

// Fixed drawings of our own, sized by the text around them; the cleaner still reads them with the rest.
const svg = (inside: string, paint: string) => new LiquidHtml(`<svg viewBox="0 0 24 24" width="1em" height="1em" ${paint} aria-hidden="true">${inside}</svg>`);
const LINES = `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

export function shopLinks(context: ShopContext): Pick<LiquidShop, "phone_url" | "email_url" | "whatsapp_url" | "whatsapp_number" | "social" | "payment_methods"> {
  // The helpers read only the store and the language of a render context.
  const ctx = context as unknown as RenderContext;
  const { phone, email, whatsapp, whatsappNumber } = storeContact(ctx);
  const digits = phone && phoneDigits(phone);
  return {
    phone_url: digits ? `tel:+${digits}` : null,
    email_url: email && `mailto:${email}`,
    whatsapp_url: whatsapp,
    whatsapp_number: whatsappNumber,
    social: (context.store.social ?? []).map(({ platform, url }) => {
      const known = getSocialPlatform(platform);
      return { platform, url, name: known?.label[context.locale] ?? platform, icon: known ? svg(`<path d="${known.icon}"/>`, `fill="currentColor"`) : null };
    }),
    payment_methods: (storePayments(ctx) ?? []).map((method) => ({
      type: method.key,
      name: method.label,
      image: method.logo ?? null,
      is_card: method.card === true,
      icon: method.logo ? null : svg(ICON_SHAPES[method.icon === "wallet" ? "smartphone" : "banknote"]!, LINES),
    })),
  };
}
