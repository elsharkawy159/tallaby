import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // As Next does: a component needs no `import React`.
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    // The integration suites share one database and some count all of it: one file at a time.
    fileParallelism: !process.env.TEST_DATABASE_URL,
    include: ["app/**/*.test.{ts,tsx}", "lib/**/*.test.ts", "components/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
