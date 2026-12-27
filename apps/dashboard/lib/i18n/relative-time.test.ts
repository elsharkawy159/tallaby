import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * "5 seconds ago" is written twice: by the server, and by the browser a moment
 * later. When the two differ, React drops the server's HTML and draws that part
 * of the page again. The element that holds the text must accept the server's
 * version (`suppressHydrationWarning`), as `TimeAgo` does.
 */
const APP_ROOT = join(__dirname, "..", "..");
const FOLDERS = ["app", "components"];

/** Files whose times are only drawn after a click, never on the server. */
const AFTER_A_CLICK = new Set(["components/layout/notification-bell.client.tsx"]);

const clientFiles = FOLDERS.flatMap((folder) =>
  readdirSync(join(APP_ROOT, folder), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".client.tsx"))
    .map((file) => join(APP_ROOT, folder, file)),
);

/** The opening tag closest before `index`: `<time dateTime={x}>`. */
function tagBefore(source: string, index: number): string {
  const before = source.slice(0, index);
  return before.slice([...before.matchAll(/<[A-Za-z]/g)].at(-1)?.index ?? 0);
}

describe("relative times", () => {
  it("accept the server's text in every client component", () => {
    const calls = clientFiles.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      return [...source.matchAll(/\bformatRelativeTime\(/g)].map((match) => ({
        file: relative(APP_ROOT, file).split(sep).join("/"),
        line: source.slice(0, match.index).split("\n").length,
        ok: tagBefore(source, match.index).includes("suppressHydrationWarning"),
      }));
    });
    expect(calls.length).toBeGreaterThan(5);
    expect(calls.filter((call) => !call.ok && !AFTER_A_CLICK.has(call.file)).map((call) => `${call.file}:${call.line}`)).toEqual([]);
  });
});
