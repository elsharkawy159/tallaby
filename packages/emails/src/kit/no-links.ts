/*
 * Text a merchant or an admin typed, shown in a Tallaby email. Mail apps turn a
 * typed link, email or phone number into something to tap, escaped or not, so
 * text that holds one isn't shown at all.
 */

/** Characters nobody sees. They can split a link so that a check misses it. */
const INVISIBLE = /[\p{Default_Ignorable_Code_Point}\p{Cf}]/gu;
/** The same, but for what real text needs: U+200C (Persian) and the variation selectors of emoji. */
const HIDDEN = /(?![\u200C\uFE0E\uFE0F])[\p{Default_Ignorable_Code_Point}\p{Cf}]/gu;
/** `Dr.Ahmed`, `No.One`, `د.أحمد`: a title or a short word, then a name that starts with a capital or has no capitals. */
const TITLE = /(?<![\p{L}\p{M}\p{N}.@/-])([Dd]r|[Mm]rs?|[Mm]s|[Nn]o|[Ss]t|[Ee]ng|[Pp]rof|[دمأ])\.(?=[\p{Lu}\p{Lo}])/gu;

const LINK_OR_EMAIL = /@|:\/\/|www\.|[\p{L}\p{M}\p{N}]\.[\p{L}\p{M}]{2,}/iu;
/** Seven digits of any script with only signs or spaces between them: a phone, an ID or an account number. */
const LONG_NUMBER = /\p{Nd}(?:[^\p{L}\p{N}]{0,6}\p{Nd}){6}/u;

/** `text` as plain text, or null when it holds a link, an email or a long number. */
export function withoutContacts(text: string): string | null {
  // With a space after the dot, no mail app reads a title and a name as a link.
  const shown = text.replace(HIDDEN, "").replace(TITLE, "$1. ").trim();
  // NFKC turns full-width letters, digits and signs into plain ones; the ideographic full stop also works as a dot in a link.
  const plain = shown.replace(INVISIBLE, "").normalize("NFKC").replace(/。/g, ".");
  return LINK_OR_EMAIL.test(plain) || LONG_NUMBER.test(plain) ? null : shown;
}

const NAME_MAX = 60;

/** A name as one line of plain text; null when there is none to show. */
export function shownName(name: string | null): string | null {
  const text = withoutContacts((name ?? "").replace(/\s+/g, " "));
  if (!text) return null;
  const letters = [...text];
  return letters.length > NAME_MAX ? `${letters.slice(0, NAME_MAX - 1).join("")}…` : text;
}
