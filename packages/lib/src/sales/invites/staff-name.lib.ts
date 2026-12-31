/**
 * A partner types their own name, and the merchant they invite reads it. Nobody may read
 * "Tallaby Support" there: a partner doesn't work at Tallaby (ROADMAP.md F-202d). Pure, safe
 * on the client.
 */

/** Letters that look like the ones of "tallaby", in small letters and without accents. */
const LATIN: Record<string, string> = Object.fromEntries(
  Object.entries({ t: "тτᴛ7", a: "аαɑᴀ4@", l: "iı1|іӏιʟ!", b: "вβьƅʙ8", y: "уүγυʏ" }).flatMap(([letter, others]) => [...others].map((other) => [other, letter])),
);
/** The ways to write the letters of «طلبي», without their marks. */
const ARABIC: Record<string, string> = { ى: "ي", ی: "ي", ے: "ي", ې: "ي", ڵ: "ل", پ: "ب", ٮ: "ب" };

/**
 * Whether a name holds "tallaby" or «طلبي», also with spaces, signs or invisible characters
 * between the letters, or with letters that only look the same. Better one name too many: it
 * costs a partner their name in the email («المطلبي»), never the invite.
 */
export function looksLikeStaff(name: string): boolean {
  const plain = [...name.normalize("NFKD").toLowerCase()]
    .map((sign) => LATIN[sign] ?? ARABIC[sign] ?? sign)
    .join("")
    .replace(/[^\p{L}]|ـ/gu, "");
  return plain.includes("tallaby") || plain.includes("طلبي");
}

/** A partner's name for a merchant to read. Null: say "a Tallaby partner" without a name. */
export const partnerName = (name: string): string | null => (looksLikeStaff(name) ? null : name);
