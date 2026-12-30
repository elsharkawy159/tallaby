/**
 * Cleaning rules for text a seller types into an email (F-16a, F-198). Pure. Links are never allowed:
 * it keeps phishing out of Tallaby's sending domain.
 */

const URL_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|me|co|eg|info|link|xyz|app|shop|store)\b)/i;
// Control characters except tab and line feed.
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000b-\u001f\u007f‎‏‪-‮⁦-⁩]/g;

/** One line of text: trimmed, single spaces, no control characters. */
export function cleanLine(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_RE, "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Body text: CRLF → LF, no control characters, at most two blank lines in a row, trimmed. */
export function cleanBody(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_RE, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

export const hasLink = (text: string) => URL_RE.test(text);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);
