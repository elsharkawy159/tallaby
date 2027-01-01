/** Text rules every AI turn shares: what goes to a model is capped, marked as data and without phone numbers. */

/** Store or visitor text as data: it can't open or close the tags a prompt uses. */
export function fence(text: string): string {
  return text.replace(/</g, "‹").replace(/>/g, "›");
}

/** One line of at most `max` characters, cut at a word when it can. */
export function capText(text: string, max: number): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

const DIGIT = "[0-9٠-٩۰-۹]";
const PHONE = new RegExp(`(?<!${DIGIT})(?:[+＋]\\s?)?${DIGIT}(?:[\\s().-]{0,2}${DIGIT}){9,14}(?!${DIGIT})`, "g");

/** Hides phone numbers: 10 to 15 digits, in any digits, with spaces, dashes or a country code. */
export function maskPhones(text: string): string {
  return text.replace(PHONE, "[phone]");
}

export type ChatMessage = { role: "user" | "assistant"; text: string };

/** The newest messages, oldest first, each one capped. */
export function trimHistory(history: readonly ChatMessage[], limits: { messages: number; chars: number }): ChatMessage[] {
  if (limits.messages <= 0) return [];
  return history.slice(-limits.messages).map(({ role, text }) => ({ role, text: capText(text, limits.chars) }));
}
