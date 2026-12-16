import type { CurrencyLabel, StoreCurrency } from "@workspace/lib";

/** One choice in a rule picker (a zone, store category or brand), named in the page language. */
export type RuleOption = { id: string; name: string };

/** A delivery area as the "Try a cart" tester prices it. */
export type RuleZoneOption = RuleOption & { price: number; freeOver: number | null; enabled: boolean };

export type RulesMoney = { currency: StoreCurrency; label: CurrencyLabel };
