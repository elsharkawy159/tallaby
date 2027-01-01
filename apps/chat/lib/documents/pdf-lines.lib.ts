/** What pdf.js says about one piece of text on a page. */
export type PdfPiece = { str: string; dir: string; transform: number[]; width: number; height: number };

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const LTR = /[A-Za-z0-9\u0660-\u0669]/;

const TWINS: Record<string, string> = { "ی": "ي", "ھ": "ه", "ک": "ك" };

/** One line as it is read. In an Arabic line the pieces run right to left, and English or numbers among them left to right. */
function readLine(pieces: PdfPiece[]): string {
  const rtl = pieces.filter(({ str }) => RTL.test(str)).length;
  const arabic = rtl > 0 && rtl >= pieces.filter(({ str }) => /[A-Za-z]/.test(str)).length;
  const byPlace = [...pieces].sort((a, b) => a.transform[4]! - b.transform[4]!);
  const order: PdfPiece[] = [];
  if (arabic) {
    let run: PdfPiece[] = [];
    for (const piece of byPlace.reverse()) {
      if (!RTL.test(piece.str) && (LTR.test(piece.str) || (run.length > 0 && !piece.str.trim()))) {
        run.unshift(piece);
        continue;
      }
      order.push(...run, piece);
      run = [];
    }
    order.push(...run);
  } else order.push(...byPlace);

  let line = "";
  order.forEach((piece, index) => {
    const before = order[index - 1];
    if (before) {
      const [left, right] = before.transform[4]! < piece.transform[4]! ? [before, piece] : [piece, before];
      const gap = right.transform[4]! - (left.transform[4]! + left.width);
      // A word is sometimes several pieces; a space is a gap you can see.
      if (gap > (piece.height || 10) * 0.15) line += " ";
    }
    line += piece.str;
  });
  // A PDF may hold Arabic as drawn letter shapes, its accents as signs of their own, and some letters as their Persian twins.
  return line
    .normalize("NFKC")
    .replace(/ ?[\u064b-\u0652]/g, "")
    .replace(/[یھک]/g, (letter) => TWINS[letter]!)
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** A page's pieces as lines, in the order of the file, so columns stay apart. */
export function pdfLines(pieces: readonly PdfPiece[]): string[] {
  const lines: PdfPiece[][] = [];
  let height = 0;
  for (const piece of pieces) {
    if (!piece.str) continue;
    const line = lines.at(-1);
    if (line && Math.abs(line[0]!.transform[5]! - piece.transform[5]!) <= Math.max(height, piece.height, 4) * 0.5) line.push(piece);
    else lines.push([piece]);
    height = piece.height || height;
  }
  return lines.map(readLine).filter(Boolean);
}
