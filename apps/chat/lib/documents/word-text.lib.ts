import { strFromU8, unzipSync } from "fflate";

/** A page of text is about 3 KB; a file that opens to more than this isn't a document somebody wrote. */
const XML_MAX = 30 * 1024 * 1024;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

const plain = (text: string) =>
  text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, decimal?: string, hex?: string, name?: string) => {
    const code = decimal ? Number(decimal) : hex ? parseInt(hex, 16) : null;
    if (code !== null) return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    return ENTITIES[name!] ?? all;
  });

/** The text of a .docx: a line per paragraph, and a table's row on one line. Throws when it isn't one. */
export function wordText(bytes: Uint8Array): string {
  const file = unzipSync(bytes, { filter: ({ name, originalSize }) => name === "word/document.xml" && originalSize <= XML_MAX })["word/document.xml"];
  if (!file) throw new Error("not a Word document");
  let text = "";
  let inRow = false;
  const xml = strFromU8(file);
  for (const match of xml.matchAll(/<w:tr[ >]|<w:t(?: [^>]*)?>[^<]*<\/w:t>|<w:(?:tab|br|cr)(?: [^>]*)?\/>|<\/w:(?:p|tc|tr)>/g)) {
    const part = match[0];
    if (part.startsWith("<w:tr")) inRow = true;
    else if (part === "</w:tr>") {
      inRow = false;
      text = `${text.replace(/[ |]+$/, "")}\n`;
    } else if (part === "</w:tc>") text = `${text.trimEnd()} | `;
    else if (part === "</w:p>") text += inRow ? " " : "\n";
    else if (part.startsWith("<w:t>") || part.startsWith("<w:t ")) text += plain(part.slice(part.indexOf(">") + 1, part.lastIndexOf("<")));
    else text += part.startsWith("<w:tab") ? " " : "\n";
  }
  return text;
}
