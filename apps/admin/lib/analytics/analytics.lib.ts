export function toNumber (value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function percentChange (current: number, previous: number): number {
  if (previous === 0) {
    return current === 0 ? 0 : 100
  }

  return Math.round(((current - previous) / previous) * 1000) / 10
}

/**
 * Ceiling on analytics queries in flight at once, process-wide.
 *
 * The postgres-js pool deadlocks — permanently, not slowly — once noticeably
 * more queries are queued than it has connections (see packages/db's pool
 * config). Against Supabase's transaction pooler (:6543) that stall shows up
 * as Suspense skeletons that never resolve ("infinite loading").
 *
 * Keep this strictly below the pool `max` (4 on serverless, 20 locally) and
 * leave headroom for auth, layout, and Server Actions that also hit the DB.
 * A per-call batch size cannot prevent oversubscription, because several
 * Suspense sections render concurrently — this counter is module-level so it
 * bounds the whole process.
 */
const MAX_QUERIES_IN_FLIGHT = 3

let inFlight = 0
const waiting: Array<() => void> = []

async function acquireSlot (): Promise<void> {
  if (inFlight < MAX_QUERIES_IN_FLIGHT) {
    inFlight += 1
    return
  }

  // Waiter inherits an existing slot from releaseSlot — do not increment again.
  await new Promise<void>((resolve) => waiting.push(resolve))
}

function releaseSlot (): void {
  const next = waiting.shift()
  if (next) {
    // Transfer the slot to the next waiter without dipping inFlight.
    // The previous acquire/release race could briefly push inFlight above
    // MAX and wedge the :6543 pooler.
    next()
    return
  }

  inFlight -= 1
}

/**
 * Run tasks concurrently, but never more than MAX_QUERIES_IN_FLIGHT at a time.
 *
 * Results come back positionally, like Promise.all, and the tuple typing keeps
 * each one's own row type — so a destructured result stays precisely typed
 * instead of collapsing to a union of every query's shape.
 */
export async function runLimited<
  const T extends ReadonlyArray<() => Promise<unknown>>
> (
  tasks: T
): Promise<{ -readonly [K in keyof T]: Awaited<ReturnType<T[K]>> }> {
  return await Promise.all(
    tasks.map(async (task) => {
      await acquireSlot()
      try {
        return await task()
      } finally {
        releaseSlot()
      }
    })
  ) as { -readonly [K in keyof T]: Awaited<ReturnType<T[K]>> }
}
