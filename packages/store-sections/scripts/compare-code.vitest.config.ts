import { defineConfig } from "vitest/config";
import base from "../vitest.config";

/** Runs only `compare-code.pages.tsx`, which writes the pages `compare-code.mjs` compares. */
export default defineConfig({ ...base, test: { ...base.test, include: ["scripts/compare-code.pages.tsx"], testTimeout: 300_000 } });
