/**
 * Runs once when the server starts (Next.js instrumentation hook).
 *
 * SELF_PROBE_WATCHDOG=1 (set in the Dockerfile) makes the server request its
 * own /api/health and exit when that stops answering, so Docker restarts it
 * (packages/lib/src/ops/self-probe-watchdog.ts). Node.js runtime only, never
 * during the build; the dynamic import keeps it out of the edge bundle.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SELF_PROBE_WATCHDOG === "1" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { startSelfProbeWatchdog } = await import("@workspace/lib/ops/self-probe-watchdog");
    startSelfProbeWatchdog({ path: "/api/health" });
  }
}
