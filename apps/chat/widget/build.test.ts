import { gzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { buildWidget } from "./build.mjs";

it("is a small script", async () => {
  const { outputFiles } = await buildWidget(false);
  const size = gzipSync(outputFiles![0]!.contents).length;
  console.info(`widget.js: ${size} bytes compressed`);
  expect(size).toBeLessThan(8 * 1024);
});
