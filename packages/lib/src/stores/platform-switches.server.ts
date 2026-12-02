/**
 * Reads a platform switch (ROADMAP.md F-87a; `platform_switches`, 0160).
 *
 * `isSwitchOn` reads fresh on every call and is never stored in
 * `@workspace/cache` (CLAUDE.md rule 8): a transaction or a write must see a
 * flip at once. Inside a transaction, pass the transaction handle so the read
 * sees the same snapshot as the writes. Page renders and read-only displays
 * call the app's wrapper instead (apps/dashboard/lib/stores/platform-switches.server.ts,
 * apps/ecommerce/lib/platform-switches.server.ts), which reads through
 * `isSwitchOnForRender`: up to 60 s behind a flip, per server process (owner,
 * 2026-11-30).
 *
 * A missing table (0160 not applied yet), a missing row or a non-true value
 * means off, which is today's behaviour. Any other database error is thrown:
 * a failed read must not silently send a request down the old path once the
 * data has moved. (Before 0160, a read inside a transaction still aborts that
 * transaction, as any failed statement does; 0160 ships before any caller.)
 */
import { db, eq, platformSwitches } from "@workspace/db";
import { createTtlMemo, SETTINGS_MEMO_TTL_MS } from "../utils/ttl-memo.server";
import { isLocallyOn, isPlatformSwitchKey, switchEnabled, type PlatformSwitchKey } from "./platform-switches.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** Postgres `undefined_table`. */
const UNDEFINED_TABLE = "42P01";

function pgErrorCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

export async function isSwitchOn(key: PlatformSwitchKey, q: Queryable = db): Promise<boolean> {
  if (!isPlatformSwitchKey(key)) return false;
  if (isLocallyOn(key)) return true;
  try {
    const [row] = await q
      .select({ enabled: platformSwitches.enabled })
      .from(platformSwitches)
      .where(eq(platformSwitches.key, key))
      .limit(1);
    return switchEnabled(row);
  } catch (error) {
    if (pgErrorCode(error) === UNDEFINED_TABLE) return false;
    throw error;
  }
}

const renderMemo = createTtlMemo<PlatformSwitchKey, boolean>(SETTINGS_MEMO_TTL_MS);

/**
 * `isSwitchOn` kept in this server process's memory for 60 s, for page renders
 * and read-only displays only (owner, 2026-11-30): a render may be up to 60 s
 * behind a flip. A failed read is not kept. Never use it in a transaction or to
 * decide a money or ledger write; call `isSwitchOn` (with the transaction
 * handle) there.
 */
export function isSwitchOnForRender(key: PlatformSwitchKey): Promise<boolean> {
  return renderMemo.get(key, () => isSwitchOn(key));
}
