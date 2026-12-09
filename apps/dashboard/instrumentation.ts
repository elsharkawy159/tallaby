/**
 * Runs once when the server starts (Next.js instrumentation hook).
 *
 * SELF_PROBE_WATCHDOG=1 (set in the Dockerfile) starts the self-probe liveness
 * watchdog: it requests /roadmap over localhost and exits the process when it
 * stops answering, so Docker restarts the container (incident 2026-12-09,
 * packages/lib/src/ops/self-probe-watchdog.ts). Node.js runtime only, never
 * during the build; the dynamic import keeps it out of the edge bundle.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.SELF_PROBE_WATCHDOG === "1" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { startSelfProbeWatchdog } = await import("@workspace/lib/ops/self-probe-watchdog");
    startSelfProbeWatchdog();
  }
}
