// Shows what changed in the repo while Codex worked, uncommitted files of other
// sessions included.
//   node changes.mjs save <snapshot.json>
//   node changes.mjs compare <snapshot.json> <allowed path>...
// `compare` exits 1 when a file outside the allowed paths changed, or HEAD moved.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();
const root = git("rev-parse", "--show-toplevel");

function snapshot() {
  const list = git("-C", root, "ls-files", "-z", "--modified", "--deleted", "--others", "--exclude-standard");
  const staged = git("-C", root, "diff", "--cached", "--name-only", "-z");
  const files = {};
  for (const path of new Set([...list.split("\0"), ...staged.split("\0")].filter(Boolean))) {
    const full = join(root, path);
    const isFile = existsSync(full) && statSync(full).isFile();
    files[path] = isFile ? createHash("sha1").update(readFileSync(full)).digest("hex") : "missing";
  }
  return { head: git("rev-parse", "HEAD"), files };
}

const [mode, file, ...allowed] = process.argv.slice(2);
if (mode === "save" && file) {
  writeFileSync(file, JSON.stringify(snapshot()));
  console.log("Saved.");
} else if (mode === "compare" && file) {
  const before = JSON.parse(readFileSync(file, "utf8"));
  const after = snapshot();
  const clean = (path) => path.replaceAll("\\", "/").replace(/^\.\//, "");
  const ok = new Set(allowed.map(clean));
  const changed = [...new Set([...Object.keys(before.files), ...Object.keys(after.files)])].filter(
    (path) => before.files[path] !== after.files[path],
  );
  const outside = changed.filter((path) => !ok.has(path));
  for (const path of changed) console.log(`${ok.has(path) ? "allowed " : "OUTSIDE "} ${path}`);
  if (!changed.length) console.log("No file changed.");
  if (before.head !== after.head) console.log(`HEAD moved: ${before.head.slice(0, 9)} -> ${after.head.slice(0, 9)}`);
  process.exit(outside.length || before.head !== after.head ? 1 : 0);
} else {
  console.error("Usage: changes.mjs save <file> | compare <file> <allowed path>...");
  process.exit(2);
}
