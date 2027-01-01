import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["actions/**/*.test.ts", "app/**/*.test.ts", "lib/**/*.test.ts", "components/**/*.test.{ts,tsx}", "messages/**/*.test.ts"],
    server: { deps: { inline: ["next-intl"] } },
  },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
});
