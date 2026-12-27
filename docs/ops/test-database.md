# The test database

Integration tests need a real Postgres, and some a real Redis. Staging is gone, so they run on your computer or in CI (`.github/workflows/test.yml`).

```bash
docker compose -f docker-compose.dev.yml up -d
node packages/db/scripts/create-test-database.mjs postgres://postgres:postgres@127.0.0.1:54329/tallaby_test

export TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/tallaby_test
export DATABASE_URL=$TEST_DATABASE_URL
export TEST_REDIS_URL=redis://127.0.0.1:63799
export TEST_SELLER_ID=f9de6575-0000-4000-8000-000000000001
pnpm --filter backend test
pnpm --filter @workspace/lib exec vitest run .integration.test --no-file-parallelism
```

- The database must be named `tallaby_test`. Under Vitest any other address, production included, is replaced by one that can't connect (`packages/db/src/drizzle/connection-guard.ts`).
- Run one file at a time (`--no-file-parallelism`): the suites share the database.
- After a new migration, drop the database and run the script again. It takes about 6 seconds.

**Like production.** The script builds the tables from `schema.ts` and replays the migrations over them for their functions and triggers (all but `0108`, an old data move). Last, `packages/db/scripts/like-production.sql` adds what production has and both miss: six functions once written by hand in Supabase, links and checks that a migration writes inside a `CREATE TABLE`, and the UTC clock. When a new migration adds a link or a check that way, put it in `schema.ts`, or in that file. Otherwise a test can pass here and the same code fail on the live site.

Every suite passes (2026-12-27: 152 files, 1,190 tests), so a failure is real. Two sellers and one category are already there, for the suites that use a store that exists; `TEST_SELLER_ID` is the first one.
