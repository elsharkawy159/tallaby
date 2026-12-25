/** The staging project. Test runs may only reach this database, or `tallaby_test` on this computer. */
const STAGING_REF = "cxqjrwjianxskhzmrkla";

/** Nothing listens here, so a query fails loudly and touches no data. */
export const BLOCKED_TEST_DATABASE_URL = "postgres://blocked:blocked@127.0.0.1:1/blocked-outside-staging";

/**
 * The address the database client connects to. Each app's `.env` points at
 * production, and `dotenv/config` loads it when a test imports this package
 * before setting DATABASE_URL, which once wrote test rows to production
 * (2026-11-04). So under Vitest anything but staging or the local `tallaby_test`
 * (packages/db/scripts/create-test-database.mjs) becomes an address that can't
 * connect. Outside tests this returns the address unchanged.
 */
export function connectionStringForEnv(env: Record<string, string | undefined>): string {
  const url = env.DATABASE_URL!;
  if (!env.VITEST) return url;
  return url?.includes(STAGING_REF) || isLocalTestDatabase(url) ? url : BLOCKED_TEST_DATABASE_URL;
}

/** The host itself, not text anywhere in the address: a password or option can't pass for it. */
function isLocalTestDatabase(url: string | undefined): boolean {
  try {
    const { hostname, pathname } = new URL(url ?? "");
    return ["127.0.0.1", "localhost"].includes(hostname) && pathname === "/tallaby_test";
  } catch {
    return false;
  }
}
