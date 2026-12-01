/**
 * One-off, owner-approved (2026-12-01; PLAN.md §13.1, §13.3): charge the Free
 * order fee for every order created while `fee_on_delivery` was on that has
 * not paid it yet, whatever its status (cancelled and returned included), as
 * placement would have charged it. Held (fake or duplicate) parts, test
 * orders, unpaid card orders, unconfirmed manual links, zero-fee parts (Pro,
 * trial, exempt) and non-USD wallets are skipped.
 *
 * Goes only through `chargeFeeOnDeliveryBacklog` → `postOrderFees("backlog")`
 * → `postStoreWalletEntryOnce` with the `order:<id>` claim (CLAUDE.md rule 7),
 * one locked transaction per order, so a re-run charges nothing new.
 *
 * Run order:
 *   1. Turn the switch off:
 *        UPDATE platform_switches SET enabled = false, changed_at = now() WHERE key = 'fee_on_delivery';
 *      and note the new changed_at (that is --to).
 *   2. Dry run (default; reads only, prints counts and USD per order status):
 *        DATABASE_URL=... npx tsx packages/db/scripts/charge-fee-backlog.ts --to <switch-off changed_at>
 *   3. Apply:
 *        DATABASE_URL=... npx tsx packages/db/scripts/charge-fee-backlog.ts --to <switch-off changed_at> --apply
 *
 * Options: --from <ISO> (default 2026-11-26T20:28:50Z, the switch-on time),
 * --to <ISO> (required), --apply (write; without it nothing is written).
 * Refuses to run while the switch is still on, and when --to is later than
 * the switch row's changed_at (the switch-off time): nothing is read or
 * written. If the switch is turned back on mid-run, each order's transaction
 * sees it and the run stops there (what was charged before stays charged).
 * Prints counts only, never a seller's or customer's data.
 */
import { FEE_BACKLOG_DEFAULT_FROM, parseFeeBacklogWindow, type FeeBacklogCounts } from "../src/wallet/fee-backlog.lib";

function readArgs(argv: string[]) {
  const args: { from?: string; to?: string; apply: boolean } = { apply: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--apply") args.apply = true;
    else if (arg === "--from") args.from = argv[++i];
    else if (arg === "--to") args.to = argv[++i];
    else if (arg.startsWith("--from=")) args.from = arg.slice("--from=".length);
    else if (arg.startsWith("--to=")) args.to = arg.slice("--to=".length);
    else throw new Error(`unknown argument ${arg} (use --to <ISO> [--from <ISO>] [--apply])`);
  }
  return args;
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const line = (label: string, c: FeeBacklogCounts) =>
  `  ${label.padEnd(20)} orders ${String(c.orders).padStart(6)}  fee entries ${String(c.entries).padStart(6)}  ${usd(c.usdCents).padStart(10)}` +
  (c.inactiveWalletEntries ? `  (wallet not active: ${c.inactiveWalletEntries}, these will fail)` : "");

async function main() {
  const args = readArgs(process.argv.slice(2));
  const window = parseFeeBacklogWindow({ from: args.from ?? FEE_BACKLOG_DEFAULT_FROM, to: args.to });

  const { db } = await import("../src/index");
  const { chargeFeeOnDeliveryBacklog } = await import("../src/wallet/fee-backlog");

  console.log(`fee_on_delivery backlog: ${args.apply ? "APPLY" : "dry run"} | window [${window.from}, ${window.to})`);
  const result = await chargeFeeOnDeliveryBacklog(db, { window, dryRun: !args.apply });
  if (result.refusedWindowAfterSwitchOff) {
    throw new Error(
      `refusing: --to ${window.to} is later than the fee_on_delivery switch-off time (changed_at ${result.switchChangedAt ?? "unknown"}). ` +
        "Pass that changed_at as --to (step 1 in this file's header). Nothing was read or written."
    );
  }
  // Refused at the start: nothing was read. Mid-run: the plan holds what was read before the stop.
  const stoppedMidRun = result.refusedSwitchOn && result.plan.total.orders > 0;
  if (result.refusedSwitchOn && !stoppedMidRun) {
    throw new Error("refusing: fee_on_delivery is still on. Turn it off first (step 1 in this file's header).");
  }

  console.log(args.apply ? "Found before charging, per order status:" : "Would charge, per order status:");
  for (const [status, counts] of Object.entries(result.plan.byStatus)) console.log(line(status, counts));
  console.log(line("TOTAL", result.plan.total));
  if (stoppedMidRun) {
    console.log(
      `STOPPED: fee_on_delivery was turned back on mid-run. Charged before the stop: orders ${result.charged}, fee entries ${result.entries} ` +
        `(unchanged: ${result.unchanged}, failed: ${result.failed}). Nothing after it was charged. Re-run only once the owner turns the switch off again.`
    );
    process.exit(3);
  }
  if (args.apply) {
    console.log(`charged orders: ${result.charged} | fee entries posted: ${result.entries} | unchanged: ${result.unchanged} | failed: ${result.failed}`);
    if (result.failed > 0) console.log("Failed orders are logged as [fee]; re-run with --apply to retry them (nothing is charged twice).");
  } else {
    console.log("Nothing was written. Re-run with --apply to charge.");
  }
  process.exit(result.failed > 0 ? 2 : 0);
}

main().catch((e) => {
  console.error("FAILED:", e instanceof Error ? e.message : e);
  process.exit(1);
});
