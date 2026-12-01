/**
 * Store-wide free delivery on the seller's zones (F-13b). Saved as
 * settings.shipping.freeShippingOver: null = none, 0 = every order, X = over X.
 * The page shows it as an on/off switch plus a choice of "over an amount" or "every order".
 */
export type FreeChoice = "over" | "all";
export type FreeMode = "none" | FreeChoice;

export function freeModeOf(value: number | null): FreeMode {
  return value === null ? "none" : value === 0 ? "all" : "over";
}

/** The switch and the picked option for a saved value. Off defaults the option to "over", so turning it on never makes every order free by surprise. */
export function freeSwitchOf(value: number | null): { on: boolean; choice: FreeChoice } {
  const mode = freeModeOf(value);
  return mode === "none" ? { on: false, choice: "over" } : { on: true, choice: mode };
}

export function freeShippingOverFor(mode: FreeMode, amount: string): number | null {
  if (mode === "none") return null;
  if (mode === "all") return 0;
  const n = Number(amount.replace(",", "."));
  return amount.trim() !== "" && Number.isFinite(n) ? n : null;
}
