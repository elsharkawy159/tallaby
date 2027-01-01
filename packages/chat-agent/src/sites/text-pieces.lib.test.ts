import { describe, expect, it } from "vitest";
import { textPieces } from "./text-pieces.lib";

describe("textPieces", () => {
  it("cuts between lines, then between words, and loses nothing", () => {
    expect(textPieces("one\ntwo\n\nthree", 8)).toEqual(["one\ntwo", "three"]);
    expect(textPieces("aaa bbb ccc ddd", 8)).toEqual(["aaa bbb", "ccc ddd"]);
    expect(textPieces("x".repeat(20), 8)).toEqual(["x".repeat(8), "x".repeat(8), "x".repeat(4)]);
    expect(textPieces(" \n ")).toEqual([]);
    const text = Array.from({ length: 300 }, (_, i) => `سطر ${i}`).join("\n");
    const pieces = textPieces(text);
    expect(pieces.join("\n")).toBe(text);
    expect(Math.max(...pieces.map((piece) => piece.length))).toBeLessThanOrEqual(600);
  });
});
