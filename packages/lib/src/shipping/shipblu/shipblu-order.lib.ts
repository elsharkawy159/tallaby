import { createHash } from "node:crypto";
import type { ShipbluPackageSize } from "../../integrations/shipblu.lib";
import type { SupplierStanding } from "../../suppliers/supplier-order.lib";
import { normalizeGovernorate } from "../governorate.lib";
import { normalizeEgyptianMobile } from "../egypt-post.lib";
import { bostaNameKey } from "../bosta/bosta-geo.lib";
import { bostaItemsDescription, piastresToEgp, type BostaOrderItemInput } from "../bosta/bosta-payload.lib";
import { bostaShipBlocker, type BostaShipBlocker } from "../bosta/bosta-ship.lib";

/** Tallaby order → ShipBlu delivery order (ROADMAP.md F-210, https://docs.shipblu.com/tutorial). Pure. */

export type ShipbluPlace = { id: number; name: string };

/** The same rules as Bosta: a failed try with another company doesn't lock the order. */
export function shipbluShipBlocker(
  order: Parameters<typeof bostaShipBlocker>[0],
  shipment: Parameters<typeof bostaShipBlocker>[1],
  supplier: SupplierStanding = "none",
): BostaShipBlocker | null {
  const carrier = shipment?.carrier === "shipblu" ? "bosta" : shipment?.carrier === "bosta" ? "seller" : (shipment?.carrier ?? null);
  return bostaShipBlocker(order, shipment && { ...shipment, carrier }, supplier);
}

export type ShipbluOrderInput = {
  orderNumber: string;
  prepaid: boolean;
  /** What is left to collect at the door, in piastres (cashDuePiastres). */
  cashDuePiastres: number;
  itemsPiastres: number;
  customerName: string;
  phone: string | null;
  fallbackPhone: string | null;
  email: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string | null;
  deliveryInstructions: string | null;
  orderNote: string | null;
  items: BostaOrderItemInput[];
};

export type ShipbluOrderBody = {
  customer: {
    full_name: string;
    phone: string;
    email?: string;
    address: { line_1: string; line_2: string; line_3?: string; zone: number };
  };
  packages: [{ package_size: ShipbluPackageSize; description?: string }];
  cash_amount: number;
  declared_value: number;
  merchant_order_reference: string;
  order_notes?: string;
  is_customer_allowed_to_open_packages: boolean;
};

export type ShipbluOrderError = "name_required" | "invalid_phone" | "address_required" | "no_items" | "zone_needed";

const clean = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
const cut = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1)}…` : value);

export function shipbluCod(input: Pick<ShipbluOrderInput, "prepaid" | "cashDuePiastres">): number {
  return input.prepaid ? 0 : piastresToEgp(Math.max(0, input.cashDuePiastres));
}

export function buildShipbluOrder(
  order: ShipbluOrderInput,
  zoneId: number | null | undefined,
  settings: { size: ShipbluPackageSize; allowToOpenPackage: boolean; note: string },
): { ok: true; body: ShipbluOrderBody } | { ok: false; error: ShipbluOrderError } {
  const name = clean(order.customerName);
  if (!name) return { ok: false, error: "name_required" };
  const phone = normalizeEgyptianMobile(order.phone) ?? normalizeEgyptianMobile(order.fallbackPhone);
  if (!phone) return { ok: false, error: "invalid_phone" };
  const line1 = clean(order.addressLine1);
  if (!line1) return { ok: false, error: "address_required" };
  if (!zoneId || !Number.isSafeInteger(zoneId) || zoneId < 1) return { ok: false, error: "zone_needed" };
  if (!order.items.some((item) => item.quantity > 0)) return { ok: false, error: "no_items" };

  const instructions = clean(order.deliveryInstructions);
  const line2 = clean(order.addressLine2);
  const description = bostaItemsDescription(order.items);
  const notes = [settings.note, order.orderNote].map(clean).filter(Boolean).join(" | ");
  const email = clean(order.email);

  return {
    ok: true,
    body: {
      customer: {
        full_name: cut(name, 100),
        phone,
        ...(email ? { email } : {}),
        address: {
          line_1: cut(line1, 250),
          // Required and never empty at ShipBlu; many addresses here have one line.
          line_2: cut(line2 || instructions || clean(order.city) || line1, 250),
          ...(line2 && instructions ? { line_3: cut(instructions, 250) } : {}),
          zone: zoneId,
        },
      },
      packages: [{ package_size: settings.size, ...(description ? { description } : {}) }],
      cash_amount: shipbluCod(order),
      declared_value: piastresToEgp(Math.max(0, order.itemsPiastres)),
      merchant_order_reference: order.orderNumber,
      ...(notes ? { order_notes: cut(notes, 500) } : {}),
      is_customer_allowed_to_open_packages: settings.allowToOpenPackage,
    },
  };
}

/**
 * `Idempotency-Key`: the same for every retry of one shipment, so a lost answer
 * never makes a second one; new after each cancelled shipment. ShipBlu wants a UUID.
 */
export function shipbluIdempotencyKey(orderId: string, cancelledBefore: number): string {
  const hex = createHash("sha256").update(`shipblu:${orderId}:${cancelledBefore}`).digest("hex");
  const variant = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** ShipBlu names hold both languages: "القاهرة الجديدة - New Cairo". */
function nameParts(name: string): string[] {
  const parts = name.split(/\s+-\s+/).map(clean).filter(Boolean);
  return parts.length ? parts : [clean(name)];
}

export function shipbluPlaceLabel(name: string, locale: string): string {
  const parts = nameParts(name);
  const arabic = (text: string) => /[\u0600-\u06ff]/.test(text);
  const wanted = parts.filter((part) => arabic(part) === locale.startsWith("ar"));
  return wanted.length ? wanted.join(" - ") : clean(name);
}

/** The ShipBlu governorate of an address, or null when no name matches. */
export function matchShipbluGovernorate(places: ShipbluPlace[], state: string | null | undefined): ShipbluPlace | null {
  const code = normalizeGovernorate(state);
  if (!code) return null;
  return places.find((place) => nameParts(place.name).some((part) => normalizeGovernorate(part) === code)) ?? null;
}

/** A city or zone whose whole name the address gives. Never a guess: the seller picks the rest. */
export function matchShipbluPlace(places: ShipbluPlace[], texts: Array<string | null | undefined>): ShipbluPlace | null {
  const wanted = new Set(texts.map((text) => bostaNameKey(clean(text))).filter(Boolean));
  if (wanted.size === 0) return null;
  const found = places.filter((place) => nameParts(place.name).some((part) => wanted.has(bostaNameKey(part))));
  return found.length === 1 ? found[0]! : null;
}
