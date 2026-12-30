import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { walletNote } from "./wallet-notes.lib";

const REPO = join(__dirname, "../../../../../..");
/** Everywhere an entry is written to a store wallet. */
const FOLDERS = ["packages/lib/src", "packages/db/src", "apps/backend/src", "apps/dashboard/lib", "apps/dashboard/actions", "apps/admin/app"];

/** The texts our code writes on wallet entries; `${…}` becomes "5". */
function writtenTexts(): string[] {
  const files = FOLDERS.flatMap((folder) =>
    readdirSync(join(REPO, folder), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.includes("node_modules"))
      .map((file) => readFileSync(join(REPO, folder, file), "utf8")),
  );
  return files.flatMap((source) =>
    [...source.matchAll(/\bpostStoreWalletEntry(?:Once)?\(/g)].flatMap((call) => {
      const line = /\n\s*description:([^\n]*)/.exec(source.slice(call.index, call.index + 1200))?.[1] ?? "";
      // A capital first letter: the words themselves, not a compared value (`provider === "paymob"`).
      return [...line.matchAll(/"([A-Z][^"]+)"|`([A-Z][^`]+)`/g)].map((text) => (text[1] ?? text[2]!).replace(/\$\{[^}]*\}/g, "5"));
    }),
  );
}

/** Written from a list or by a migration, so the scan can't see them. */
const OTHER_TEXTS = [
  "Tallaby Plus", "Tallaby Basic", "Tallaby Pro", "Order status emails", "WhatsApp order status messages", "Remove Tallaby badge",
  "Wallet moved to EGP", "Wallet moved to USD", "Balance rounded to whole EGP", "Tallaby launch credit",
];

describe("walletNote", () => {
  it("has the seller's own words for every text our code writes", () => {
    const written = [...new Set(writtenTexts())].filter((text) => !text.startsWith("App: "));
    expect(written.length).toBeGreaterThan(10);
    expect([...written, ...OTHER_TEXTS].filter((text) => !walletNote(text))).toEqual([]);
  });

  it("finds each text in both languages, with its value", () => {
    for (const text of [...writtenTexts().filter((t) => !t.startsWith("App: ")), ...OTHER_TEXTS]) {
      const note = walletNote(text)!;
      for (const notes of [ar.storeWallet.notes, en.storeWallet.notes] as Record<string, string>[]) {
        expect(notes[note.key], note.key).toBeTruthy();
        for (const name of Object.keys(note.values ?? {})) expect(notes[note.key]).toContain(`{${name}}`);
      }
    }
  });

  it("keeps the number and the domain", () => {
    expect(walletNote("AI credits: 600")).toEqual({ key: "aiCredits", values: { count: "600" } });
    expect(walletNote("Domain noor.com (1 year)")).toEqual({ key: "domain", values: { domain: "noor.com" } });
  });

  it("leaves an admin's own words alone", () => {
    for (const text of ["Thanks for your patience", "constructor", "", null]) expect(walletNote(text)).toBeNull();
  });
});
