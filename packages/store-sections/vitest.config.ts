import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Tests that read the whole catalogue or the source tree pass 5 seconds on a busy computer.
    testTimeout: 30_000,
    isolate: false,
    setupFiles: ["../../scripts/vitest-shared-modules.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
