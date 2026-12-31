/**
 * What the chat costs a store page (docs/plans/tallaby-chat.md §8): its button
 * is at most 2 KB gzip, and the chat itself, loaded when it is opened, 30 KB.
 * React, Next.js and next-intl are on every store page already, so they aren't counted.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";

const dir = fileURLToPath(new URL(".", import.meta.url));
const app = path.resolve(dir, "../../../../../../..");

async function bundle(file: string, external: string[] = []) {
  const result = await build({
    entryPoints: [path.join(dir, file)],
    bundle: true,
    minify: true,
    format: "esm",
    write: false,
    metafile: true,
    jsx: "automatic",
    tsconfigRaw: {},
    alias: { "@": app },
    external: ["react", "react/jsx-runtime", "react-dom", "next/*", "next-intl", ...external],
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  const inputs = Object.entries(Object.values(result.metafile.outputs)[0]!.inputs).filter(([, input]) => input.bytesInOutput > 0).map(([name]) => name);
  return { gzip: gzipSync(result.outputFiles[0]!.text, { level: 9 }).length, inputs };
}

describe("the chat's size on a store page", () => {
  it("adds at most 2 KB for the button, with nothing of the chat, zod or server code", async () => {
    const { gzip, inputs } = await bundle("launcher.client.tsx", ["./panel.client", "@/i18n/navigation"]);
    console.info(`chat button gzip: ${gzip} B`, inputs);
    expect(gzip).toBeLessThanOrEqual(2 * 1024);
    expect(inputs.filter((name) => /panel|ai-chat-ui|chat-agent|zod|store-editor|packages[\\/]db/.test(name))).toEqual([]);
  }, 30_000);

  it("loads at most 30 KB when it is opened", async () => {
    const { gzip, inputs } = await bundle("panel.client.tsx", ["@/i18n/navigation"]);
    console.info(`chat panel gzip: ${gzip} B`);
    expect(gzip).toBeLessThanOrEqual(30 * 1024);
    expect(inputs.filter((name) => /zod|store-editor|packages[\\/](db|chat-agent|agent|ai)[\\/]/.test(name))).toEqual([]);
  }, 30_000);
});
