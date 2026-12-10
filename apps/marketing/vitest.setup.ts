import { vi } from "vitest";

// Outside Next's compiler "use cache" is an inert string, so cacheLife and cacheTag have no cache
// scope to write to and would throw: in tests they do nothing, and the cached functions just run.
vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  cacheLife: () => {},
  cacheTag: () => {},
}));
