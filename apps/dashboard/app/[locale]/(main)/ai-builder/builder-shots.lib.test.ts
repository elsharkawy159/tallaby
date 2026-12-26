import { describe, expect, it } from "vitest";
import { parseBuilderState, type BuilderShotsOutput, type BuilderState } from "./builder.dto";
import { applyIntakeReading, applyShotsReading, cleanIntakeReading, patchFileRow } from "./builder-intake.lib";
import { applyCardAnswers, currentRound, fileProblems, nextCard } from "./builder-questions.lib";

const output = (patch: Partial<BuilderShotsOutput> = {}): BuilderShotsOutput => ({
  storeNameAr: null, storeNameEn: null, industryHint: "perfume", audience: null, tone: null, styleWords: [], taglineAr: null, taglineEn: null, photoKeywordsEn: [],
  phone: null, whatsapp: null, email: null, socialLinks: [], pageName: null, pageBio: null, pagePhone: null, pageProducts: [], ...patch,
});
const v2 = (patch: Partial<BuilderState> = {}): BuilderState => ({ ...parseBuilderState({}), flow: "v2", ...patch });

describe("screenshots of the seller's page", () => {
  const shots = output({
    pageName: "Oud <b>House</b>",
    pageBio: "عطور شرقية",
    pagePhone: "010 1234 5678",
    pageProducts: [{ name: "Oud Royal", price: 450 }, { name: "oud  royal", price: 1 }, { name: "Musk", price: null }, { name: "Free", price: 0 }],
  });

  it("become products the seller must check, with no stock and no photo", () => {
    const state = applyShotsReading(v2(), shots, "key");
    expect(state.fileRows.map(({ name, price, stock, images, check }) => ({ name, price, stock, images, check }))).toEqual([
      { name: "Oud Royal", price: 45_000, stock: null, images: [], check: true },
      { name: "Musk", price: null, stock: null, images: [], check: true },
      { name: "Free", price: null, stock: null, images: [], check: true },
    ]);
    expect(state).toMatchObject({ about: "عطور شرقية", fileReviewed: false, fileKey: "key" });
  });

  it("a read price waits for the seller even when nothing is missing", () => {
    const read = applyShotsReading(v2({ intakeDone: true, name: "Oud", industryId: "beauty", colorDone: true, styleDone: true, shortlist: ["a"], templateKey: "a" }), output({ pageProducts: [{ name: "Oud Royal", price: 450 }] }), "key");
    const stocked = { ...read, fileRows: read.fileRows.map((row) => patchFileRow(row, { unlimited: true })!) };
    expect(fileProblems(stocked)).toEqual([{ row: 1, name: "Oud Royal", missing: [], readPrice: 450 }]);
    expect(currentRound(stocked)).toBe("products");
    const done = applyCardAnswers(stocked, { fileFix: { choice: "continue" } }) as { state: BuilderState };
    expect(currentRound(done.state)).toBe("selling");
  });

  it("never replace what the seller gave, and the name and number are only offered", () => {
    const own = v2({ about: "شنط جلد", contact: { phone: "01111111111", whatsapp: null, email: null } });
    const state = applyIntakeReading(applyShotsReading(own, shots, "key"), cleanIntakeReading(shots, "شنط جلد"));
    expect(state).toMatchObject({ about: "شنط جلد", name: null, contact: { phone: "01111111111", whatsapp: null }, pageName: "Oud House" });
    expect(state.pageWhatsapp).toMatch(/1012345678$/);
    const name = nextCard(state).questions.find((q) => q.id === "storeName");
    expect(name?.options).toEqual([{ value: "page", label: "Oud House" }]);
    expect((applyCardAnswers(state, { storeName: { choice: "page" } }) as { state: BuilderState }).state.name).toBe("Oud House");

    const withFile = v2({ fileRows: [{ row: 2, name: "Bag", nameEn: null, price: 100, compareAt: null, stock: 1, unlimited: false, images: [], category: null, description: null, sku: null }] });
    expect(applyShotsReading(withFile, shots, "key").fileRows).toHaveLength(1);
  });
});
