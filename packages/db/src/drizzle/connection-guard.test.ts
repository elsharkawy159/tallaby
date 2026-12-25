import { describe, expect, it } from "vitest";
import { BLOCKED_TEST_DATABASE_URL, connectionStringForEnv } from "./connection-guard";

const STAGING = "postgres://u:p@db.cxqjrwjianxskhzmrkla.supabase.co:5432/postgres";
const PRODUCTION = "postgres://u:p@db.sakwqwocbccpyrmwjowq.supabase.co:5432/postgres";

describe("database connection under tests", () => {
  it("blocks production and any other address under Vitest", () => {
    expect(connectionStringForEnv({ DATABASE_URL: PRODUCTION, VITEST: "true" })).toBe(BLOCKED_TEST_DATABASE_URL);
    expect(connectionStringForEnv({ DATABASE_URL: "postgres://localhost/x", VITEST: "true" })).toBe(BLOCKED_TEST_DATABASE_URL);
    expect(connectionStringForEnv({ VITEST: "true" })).toBe(BLOCKED_TEST_DATABASE_URL);
  });

  it("allows staging under Vitest", () => {
    expect(connectionStringForEnv({ DATABASE_URL: STAGING, VITEST: "true" })).toBe(STAGING);
  });

  it("allows only the local test database by name, never by text elsewhere in the address", () => {
    const local = "postgres://postgres:postgres@127.0.0.1:54329/tallaby_test";
    expect(connectionStringForEnv({ DATABASE_URL: local, VITEST: "true" })).toBe(local);
    for (const url of [
      "postgres://127.0.0.1/postgres",
      "postgres://u:p@db.sakwqwocbccpyrmwjowq.supabase.co:5432/tallaby_test",
      "postgres://u:127.0.0.1@db.example.com/tallaby_test",
      "not an address",
    ]) {
      expect(connectionStringForEnv({ DATABASE_URL: url, VITEST: "true" }), url).toBe(BLOCKED_TEST_DATABASE_URL);
    }
  });

  it("changes nothing outside tests", () => {
    expect(connectionStringForEnv({ DATABASE_URL: PRODUCTION })).toBe(PRODUCTION);
  });
});
