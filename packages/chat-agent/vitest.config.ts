import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    testTimeout: 30_000,
    // One test runs the migration again, which locks tables the other database files use.
    fileParallelism: !process.env.TEST_DATABASE_URL,
  },
});
