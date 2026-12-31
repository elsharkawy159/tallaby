import type { ShippingStatus } from "../shipment-status.lib";

/**
 * ShipBlu's order statuses (https://docs.shipblu.com/statuses). They are words;
 * `shipments.external_state_code` and `shipment_carrier_events.state_code` are
 * numbers, so each word has our own code here. Never renumber one: saved rows
 * use it.
 */
type State = { code: number; status: ShippingStatus | null; attention: boolean };

const STATES = {
  created: { code: 1, status: "assigned", attention: false },
  pickup_requested: { code: 2, status: "assigned", attention: false },
  out_for_pickup: { code: 3, status: "assigned", attention: false },
  pickup_rescheduled: { code: 4, status: "assigned", attention: false },
  cancelled: { code: 5, status: "cancelled", attention: false },
  picked_up: { code: 10, status: "out_for_delivery", attention: false },
  in_transit: { code: 11, status: "out_for_delivery", attention: false },
  en_route: { code: 12, status: "out_for_delivery", attention: false },
  in_processing: { code: 13, status: "out_for_delivery", attention: false },
  ops_delay: { code: 14, status: null, attention: true },
  out_for_delivery: { code: 20, status: "out_for_delivery", attention: false },
  delivery_attempted: { code: 21, status: "out_for_delivery", attention: true },
  reattempt_delivery: { code: 22, status: "out_for_delivery", attention: false },
  delivered: { code: 30, status: "delivered", attention: false },
  // On its way back. It isn't returned until the seller has it.
  return_to_origin: { code: 40, status: "out_for_delivery", attention: true },
  return_requested: { code: 41, status: "out_for_delivery", attention: true },
  out_for_return: { code: 42, status: "out_for_delivery", attention: true },
  return_attempted: { code: 43, status: "out_for_delivery", attention: true },
  return_postponed: { code: 44, status: "out_for_delivery", attention: true },
  return_refused: { code: 45, status: "out_for_delivery", attention: true },
  returned: { code: 50, status: "returned", attention: false },
  returned_to_origin: { code: 51, status: "returned", attention: false },
  on_hold: { code: 60, status: null, attention: true },
  release_hold: { code: 61, status: null, attention: false },
  damaged: { code: 70, status: "failed", attention: true },
  lost: { code: 71, status: "failed", attention: true },
  forfeited: { code: 72, status: "failed", attention: true },
} as const satisfies Record<string, State>;

export type ShipbluState = keyof typeof STATES;

/** A status ShipBlu adds later: recorded, moves nothing. */
export const SHIPBLU_UNKNOWN_CODE = 0;

const BY_CODE = new Map<number, State>(Object.values(STATES).map((state) => [state.code, state]));

export function isShipbluState(value: unknown): value is ShipbluState {
  return typeof value === "string" && Object.hasOwn(STATES, value);
}

export function shipbluStateCode(state: string): number {
  return isShipbluState(state) ? STATES[state].code : SHIPBLU_UNKNOWN_CODE;
}

export function shipbluStateEffect(code: number): { status: ShippingStatus | null; attention: boolean } {
  const state = BY_CODE.get(code);
  return { status: state?.status ?? null, attention: state?.attention ?? false };
}

export const SHIPBLU_CANCELLED_CODE = STATES.cancelled.code;

/** Before pickup: the only statuses a business can still cancel. */
export function canCancelShipbluState(state: string | null): boolean {
  return state === "created" || state === "pickup_requested" || state === "out_for_pickup" || state === "pickup_rescheduled";
}

/** Statuses ShipBlu sends to a webhook; the rest are only seen by asking. */
export const SHIPBLU_WEBHOOK_EVENTS = [
  "out_for_pickup",
  "picked_up",
  "in_transit",
  "en_route",
  "out_for_delivery",
  "delivery_attempted",
  "delivered",
  "return_to_origin",
  "out_for_return",
  "return_attempted",
  "return_postponed",
  "returned",
  "cancelled",
  "forfeited",
] as const satisfies readonly ShipbluState[];
