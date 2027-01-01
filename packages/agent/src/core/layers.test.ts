import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The layer order of docs/plans/tallaby-chat.md §8: products → agent core →
 * models. Walks the real files from a package's entry, so a wrong import
 * anywhere below it fails here.
 */

const PACKAGES = path.resolve(__dirname, "../../..");
const IMPORT = /(?:^|\n)\s*(?:import|export)\b[^;"']*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g;

export function importsOf(source: string): string[] {
  return [...source.matchAll(IMPORT)].map((match) => (match[1] ?? match[2] ?? match[3])!);
}

/** Every package the entry reaches through its own files: [file, package]. */
function outsideImports(entry: string): [string, string][] {
  const found: [string, string][] = [];
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const name of importsOf(readFileSync(file, "utf8"))) {
      if (!name.startsWith(".")) {
        found.push([path.relative(PACKAGES, file).replaceAll("\\", "/"), name]);
        continue;
      }
      const base = path.resolve(path.dirname(file), name);
      const next = [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), base].find((candidate) => existsSync(candidate) && /\.tsx?$/.test(candidate));
      if (!next) throw new Error(`${file}: can't find ${name}`);
      visit(next);
    }
  };
  visit(entry);
  return found;
}

describe("AI layers", () => {
  it("the core imports only the model layer and zod, and stays in its own folder", () => {
    const imports = outsideImports(path.join(PACKAGES, "agent/src/core/index.ts"));
    expect(imports.filter(([, name]) => name !== "@workspace/ai" && name !== "zod")).toEqual([]);
    expect(imports.filter(([file]) => !file.startsWith("agent/src/core/"))).toEqual([]);
  });

  it("the chat reaches AI only through the core, and store data only in its connectors", () => {
    const imports = outsideImports(path.join(PACKAGES, "chat-agent/src/index.ts"));
    const allowed = (file: string, name: string) =>
      name === "zod" ||
      name.startsWith("node:") ||
      name === "@workspace/agent/core" ||
      // Counts messages per shopper and network.
      (name === "@workspace/redis" && file === "chat-agent/src/chat/message-limits.server.ts") ||
      (name === "@workspace/db/log" && file.startsWith("chat-agent/src/billing/")) ||
      // Arabic spelling rules: pure text, no data.
      name === "@workspace/lib/docs/docs-search" ||
      // An outside store is its saved rows and its public pages, never Tallaby's own stores.
      (/^chat-agent\/src\/connectors\/(?:external\/|search-score\.server)/.test(file) && name === "@workspace/db") ||
      (/^chat-agent\/src\/(?:connectors\/external|sites)\//.test(file) && name === "@workspace/store-reader") ||
      ((file.startsWith("chat-agent/src/connectors/tallaby/") || /^chat-agent\/src\/(?:accounts|sites|settings|quota|knowledge|conversations|chat|documents|stats|billing)\//.test(file)) && (name === "@workspace/db" || (name === "@workspace/db/supabase/service" && file === "chat-agent/src/settings/chat-image.server.ts") || name.startsWith("@workspace/lib")));
    expect(imports.filter(([file, name]) => !allowed(file, name))).toEqual([]);
    expect(imports.length).toBeGreaterThan(5);
  });

  it("the shared chat screens know no product, app or language file", () => {
    const allowed = new Set(["react", "zustand", "zustand/vanilla", "lucide-react", "@workspace/ui/lib/utils"]);
    const imports = outsideImports(path.join(PACKAGES, "ai-chat-ui/src/index.ts"));
    expect(imports.filter(([, name]) => !allowed.has(name))).toEqual([]);
    expect(imports.length).toBeGreaterThan(5);
  });

  it("the chat window gets its links, photos and prices from the app", () => {
    const allowed = new Set(["react", "next-intl", "lucide-react", "@workspace/ai-chat-ui", "@workspace/ai-chat-ui/types", "@workspace/store-sections/palette", "@workspace/chat-agent/settings", "@workspace/chat-agent/types"]);
    const imports = ["window/chat-window.client.tsx", "look/index.ts"].flatMap((file) => outsideImports(path.join(PACKAGES, "store-chat-ui/src", file)));
    expect(imports.filter(([, name]) => !allowed.has(name))).toEqual([]);
    expect(imports.length).toBeGreaterThan(5);
  });

  it("the store reader knows no product of ours and no database", () => {
    const imports = outsideImports(path.join(PACKAGES, "store-reader/src/index.ts"));
    expect(imports.filter(([, name]) => name !== "cheerio" && !name.startsWith("node:") && name !== "@workspace/lib/agents/safe-fetch")).toEqual([]);
    expect(imports.length).toBeGreaterThan(1);
  });

  it("sees every way to import", () => {
    expect(importsOf('import a from "a";\nimport type {\n  B,\n} from "b";\nexport * from "c";\nimport "d";\nconst e = await import("e");')).toEqual(["a", "b", "c", "d", "e"]);
  });
});
