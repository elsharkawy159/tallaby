# The test database

Integration tests need a real Postgres, and some a real Redis. Staging is gone, so they run on your computer or in CI (`.github/workflows/test.yml`).

```bash
docker compose -f docker-compose.dev.yml up -d
node packages/db/scripts/create-test-database.mjs postgres://postgres:postgres@127.0.0.1:54329/tallaby_test

export TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/tallaby_test
export DATABASE_URL=$TEST_DATABASE_URL
export TEST_REDIS_URL=redis://127.0.0.1:63799
pnpm --filter backend test
```

- The database must be named `tallaby_test`. Under Vitest any other address, production included, is replaced by one that can't connect (`packages/db/src/drizzle/connection-guard.ts`).
- The script builds tables from `schema.ts`, then replays the migrations for their functions and triggers. It takes about 5 seconds. Two old data moves can't be replayed; it lists them.
- After a new migration, drop the database and run the script again.

**Known failures (2026-12-25), older than this setup:** several integration suites in `packages/db/src/{wallet,inventory}` and `packages/lib/src/orders` use fixtures from before stores, EGP prices or the one-store Free plan. CI runs only the suites that pass.
