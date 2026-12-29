import { latinDigits } from "@workspace/lib/freelancers";

/* What people type in a form, as the schemas want it. */

/** Null when empty. What isn't a number becomes NaN, which the schema refuses. */
export const typedNumber = (typed: string) => (typed.trim() ? Number(latinDigits(typed.trim())) : null);

/** A saved amount in its box: "1500", not "1500.00". */
export const typedPrice = (saved: string | null | undefined) => (saved ?? "").replace(/\.00$/, "");

/** The normalized number, "" for an empty box, or a text the schema refuses: a wrong number must never be dropped without a word. */
export const phoneAnswer = (typed: string, number: string) => number || (typed.trim() ? "?" : "");
