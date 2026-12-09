/**
 * Runs once when the server starts (Next.js instrumentation hook).
 *
 * SELF_PROBE_WATCHDOG=1 (set in the Dockerfile) starts the self-probe liveness
 * watchdog: every 60 s it loads a real store's home page over localhost, with
 * that store's Host header (SELF_PROBE_HOST), and exits the process when it
 * stops answering 3 times in a row, so Docker restarts the container. On
 * 2026-12-09 every store page hung (Cloudflare 524) while the container stayed
 * "healthy" (packages/lib/src/ops/self-probe-watchdog.ts). Any HTTP answer
 * counts as alive, so a missing store or a DB outage never restart-loops.
 * Node.js runtime only, never during the build; the dynamic import keeps it
 * out of the edge bundle.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.SELF_PROBE_WATCHDOG === "1" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const host = process.env.SELF_PROBE_HOST?.trim();
    if (!host) return;
    const { startSelfProbeWatchdog } = await import("@workspace/lib/ops/self-probe-watchdog");
    startSelfProbeWatchdog({ host, path: "/" });
  }
}
