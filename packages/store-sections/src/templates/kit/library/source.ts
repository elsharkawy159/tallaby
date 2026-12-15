/**
 * The `source` tag of a section inserted from the Liquid library:
 * `liquid:<entryId>@<hash>`, the hash being FNV-1a (32-bit) of the kit file as
 * the section stores it (`codeFileHash`: its code element's source, CSS and
 * normalized schema, re-joined). The stored schema orders its keys
 * differently from the composed file, and re-joining it is stable, so the
 * editor can recompute the hash from the draft alone. It offers "Switch look"
 * only while the section's code still hashes to the tag, so a section whose
 * code the seller edited keeps its settings but loses the switch. Never
 * affects rendering. Pure, safe in the browser.
 */
import { joinSectionFile, type SectionFileParts } from "../../../code/section-file";

const encoder = new TextEncoder();

/** FNV-1a 32-bit over the text's UTF-8 bytes, as 8 lowercase hex chars. */
export function kitSourceHash(file: string): string {
  let hash = 0x811c9dc5;
  for (const byte of encoder.encode(file)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** The hash of a stored code element (`source`, `css`, `schema` of its props). */
export const codeFileHash = (code: SectionFileParts): string => kitSourceHash(joinSectionFile(code));

export const liquidSourceTag = (entryId: string, file: string): string => `liquid:${entryId}@${kitSourceHash(file)}`;

const LIQUID_SOURCE = /^liquid:([a-z][a-z0-9-]{1,47})@([0-9a-f]{8})$/;

export function parseLiquidSource(source: string | undefined): { entryId: string; hash: string } | null {
  const match = source ? LIQUID_SOURCE.exec(source) : null;
  return match ? { entryId: match[1]!, hash: match[2]! } : null;
}
