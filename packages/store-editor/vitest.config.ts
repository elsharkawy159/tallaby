import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    isolate: false,
    setupFiles: ["../../scripts/vitest-shared-modules.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
