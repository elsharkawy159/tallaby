export const PIECE_MAX = 600;

/** A page's text in pieces a question can find, cut between lines, and between words when a line is too long. */
export function textPieces(text: string, max = PIECE_MAX): string[] {
  const pieces: string[] = [];
  let piece = "";
  const close = () => {
    if (piece) pieces.push(piece);
    piece = "";
  };
  for (const line of text.split("\n").map((part) => part.trim()).filter(Boolean)) {
    if (piece && piece.length + line.length + 1 > max) close();
    if (line.length <= max) {
      piece = piece ? `${piece}\n${line}` : line;
      continue;
    }
    for (const word of line.split(" ").flatMap((part) => part.match(new RegExp(`.{1,${max}}`, "gsu")) ?? [])) {
      if (piece && piece.length + word.length + 1 > max) close();
      piece = piece ? `${piece} ${word}` : word;
    }
    close();
  }
  close();
  return pieces;
}
