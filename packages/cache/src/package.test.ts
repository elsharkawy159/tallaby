import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("@workspace/cache", () => {
  // The backend runs from source with tsx. Without this it loads these files as
  // CommonJS, their named exports can't be imported and `pnpm dev` won't start.
  it("is declared an ES module", () => {
    const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(manifest.type).toBe("module");
  });
});
