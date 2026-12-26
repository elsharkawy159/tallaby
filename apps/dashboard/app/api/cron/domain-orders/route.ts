import { NextResponse } from "next/server";
import { applyInvalidation, invalidateCustomDomain } from "@workspace/cache";
import { db, eq, stores } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { advanceDomainOrder, domainBuyingAvailable, dueDomainOrders } from "@workspace/lib/domains/server";

export const maxDuration = 110;

/** Stop taking new orders after this, so a run ends before the next one (every 2 minutes). */
const BUDGET_MS = 50_000;

/**
 * Every 2 minutes (apps/backend/src/worker/schedules.ts): moves bought-domain
 * orders the page didn't finish (ROADMAP.md F-133g): a registration charged but
 * not sent, an unclear one (replayed with the same idempotency key, then looked
 * up at name.com), and domains still connecting. Each step claims its order,
 * so a parallel run or the seller's open page never does it twice. Logs counts only.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  try {
    // Off (switch, env or 0222 missing): nothing to do. Open orders from before a switch-off still finish.
    const ids = await dueDomainOrders(20).catch((error) => {
      if ((error as { cause?: { code?: string } })?.cause?.code === "42P01") return [];
      throw error;
    });
    if (!ids.length) return NextResponse.json({ due: 0, available: await domainBuyingAvailable() });
    const statuses: Record<string, number> = {};
    const started = Date.now();
    for (const id of ids) {
      if (Date.now() - started > BUDGET_MS) break;
      try {
        const status = await advanceDomainOrder(id, {
          onDomainChanged: async ({ storeId, domain }) => {
            const [store] = await db.select({ subdomain: stores.subdomain }).from(stores).where(eq(stores.id, storeId)).limit(1);
            if (store) await applyInvalidation(invalidateCustomDomain(store.subdomain, domain), { from: "dashboard", mode: "route" });
          },
        });
        statuses[status ?? "none"] = (statuses[status ?? "none"] ?? 0) + 1;
      } catch (error) {
        logServerError("integration", "domain order step failed", { orderId: id }, error);
        statuses.error = (statuses.error ?? 0) + 1;
      }
    }
    return NextResponse.json({ due: ids.length, statuses });
  } catch (error) {
    logServerError("integration", "domain orders run failed", {}, error);
    return NextResponse.json({ error: "Domain orders run failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
