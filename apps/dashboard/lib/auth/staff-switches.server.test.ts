import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { STAFF_PERMISSIONS, STAFF_SWITCHES, SWITCH_NEEDS, toggleSwitch, type StaffSwitch } from "@workspace/lib/staff";
import { asStaffWith, defaultWorld, STORE, staffWorldModule } from "./staff-world.fixture";

/**
 * F-196: every switch on the Team members page is a real lock on the server,
 * not only a hidden button. Each one is asked for by server code, and the
 * guard refuses it to a person who has every other switch. Single features
 * test their own actions in `*.staff.server.test.ts`.
 */
vi.mock("server-only", () => ({}));

const ROOT = process.cwd();
const isServer = (file: string, source: string) =>
  !/\.test\.|\.fixture\.|\.client\.|sidebar\.config|team-access/.test(file) && !/^\s*["']use client["']/m.test(source.slice(0, 200));

function sources(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => {
      const source = readFileSync(join(ROOT, dir, file), "utf8");
      return isServer(file, source) ? [source] : [];
    });
}

describe("every switch is enforced on the server", () => {
  const code = ["app", "actions", "lib", "components"].flatMap(sources).join("\n");

  it.each(STAFF_PERMISSIONS)("server code asks for %s", (key) => {
    expect(code.includes(`"${key}"`)).toBe(true);
  });

  it("asks for no key that doesn't exist any more", () => {
    for (const old of ["products.manage", "marketing.manage", "media.manage"]) expect(code.includes(`"${old}"`)).toBe(false);
  });

  it.each(STAFF_SWITCHES)("%s: allowed with it, refused with every other switch", async (key: StaffSwitch) => {
    const world = defaultWorld();
    const guard = staffWorldModule(() => world);
    asStaffWith(world, toggleSwitch([], key, true));
    await expect(guard.requireStoreAccess(STORE, key)).resolves.toMatchObject({ actor: { kind: "staff" } });

    const without = toggleSwitch(STAFF_SWITCHES, key, false);
    expect(without.length).toBeGreaterThan(0);
    asStaffWith(world, without);
    await expect(guard.requireStoreAccess(STORE, key)).rejects.toMatchObject({ code: "forbidden" });
  });

  it("turning a switch off also takes what needs it", () => {
    for (const [key, needs] of Object.entries(SWITCH_NEEDS)) expect(toggleSwitch(STAFF_SWITCHES, needs as StaffSwitch, false)).not.toContain(key);
  });
});
