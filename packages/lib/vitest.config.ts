import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    // Tests that read the whole catalogue or the source tree pass 5 seconds on a busy computer.
    testTimeout: 30_000,
    // Integration files each open a pool against TEST_DATABASE_URL; in parallel
    // they can exceed the Supabase session pooler (15 clients). Serialize them
    // when a DB is used.
    fileParallelism: !process.env.TEST_DATABASE_URL,
  },
})
