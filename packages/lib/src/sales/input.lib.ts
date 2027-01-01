/** What people type about a merchant, checked the same way for invites and leads (ROADMAP.md F-202d). Pure, safe on the client. */
import { z } from "zod";

/** One line, without the characters nobody sees. */
export const plain = (text: string) => text.normalize("NFKC").replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "").trim();

/** At least so many characters, counted as the database does: an emoji is one. */
export const atLeast = (min: number) => (text: string) => [...text].length >= min;
/** Why an admin did something, in their words. */
export const reasonText = z.string().trim().max(500).refine(atLeast(3));

export const orNull = (value: string | undefined) => value || null;
export const line = (max: number) => z.string().max(500).transform(plain).pipe(z.string().max(max)).optional().transform(orNull);
/** Text of several lines. */
export const longText = (max: number) =>
  z
    .string()
    .transform((text) => text.replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n]/gu, "").trim())
    .pipe(z.string().max(max))
    .optional()
    .transform(orNull);

/** A web address as a browser reads it, or null for anything else. `shop.com` means https. */
function webAddress(typed: string): string | null {
  const text = typed.trim();
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    const fine = /^https?:$/.test(url.protocol) && url.hostname.includes(".") && !url.username && !url.password;
    return fine && url.href.length <= 300 ? url.href : null;
  } catch {
    return null;
  }
}
/** The addresses among some typed lines, without the empty ones. */
export const web = (max: number) => (lines: string[], context: z.RefinementCtx): string[] => {
  const typed = lines.filter((text) => text.trim() !== "");
  const addresses = typed.map(webAddress).filter((address) => address !== null);
  if (typed.length > max || addresses.length < typed.length) context.addIssue({ code: "custom" });
  return addresses;
};
