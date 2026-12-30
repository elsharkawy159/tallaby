import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { AGENT_RATE_LIMITS } from "@workspace/lib/agents";
import { listApiKeys } from "@workspace/lib/agents/server";
import { planAllows } from "@workspace/lib/billing";
import { docsUrl } from "@workspace/lib/docs/docs-links";
import type { StoreRow } from "@workspace/lib/stores/server";
import { listWebhooks } from "@workspace/lib/webhooks/server";
import { loadSeller } from "@/lib/auth/require-seller.server";
import { DeveloperApiApp } from "./developer-api.client";
import type { DeveloperApiScreen } from "./developer-api.dto";

type Owner = { sellerId: string; storeId: string };

const logFailed = (what: string, { storeId }: Owner, error: unknown) =>
  logServerError("integration", `developer api: ${what} list failed`, { storeId }, error);

async function loadKeys(owner: Owner): Promise<DeveloperApiScreen["keys"]> {
  try {
    return await listApiKeys(owner);
  } catch (error) {
    logFailed("keys", owner, error);
    return null;
  }
}

async function loadWebhooks(owner: Owner): Promise<DeveloperApiScreen["webhooks"]> {
  try {
    const result = await listWebhooks(owner);
    if (result.success) return { state: "ready", list: result.data };
    // `not_available`: migration 0198 isn't applied yet.
    return { state: result.error === "not_available" ? "not_available" : "error" };
  } catch (error) {
    logFailed("webhooks", owner, error);
    return { state: "error" };
  }
}

/**
 * Store settings › API keys and webhooks (ROADMAP.md F-17d). `store` is the session
 * seller's (loadStorePage, rule 5). Never cached, and no list holds a key or a
 * secret. One list that can't be read doesn't hide the other.
 */
export async function DeveloperApiSettings({ store, readOnly }: { store: StoreRow; readOnly: boolean }) {
  const owner = { sellerId: store.sellerId, storeId: store.id };
  const [locale, account, keys, webhooks] = await Promise.all([getLocale(), loadSeller(store.sellerId), loadKeys(owner), loadWebhooks(owner)]);
  const existing = [...(keys ?? []), ...(webhooks.state === "ready" ? webhooks.list : [])];
  return (
    <DeveloperApiApp
      storeId={store.id}
      storeName={store.name}
      readOnly={readOnly}
      screen={{
        limits: {
          perMinute: AGENT_RATE_LIMITS.minute.limit,
          perDay: AGENT_RATE_LIMITS.api_day.limit,
          changesPerMinute: AGENT_RATE_LIMITS.write_minute.limit,
        },
        keys,
        webhooks,
        locked: planAllows(account, "developerApi")
          ? false
          : { paused: existing.some(({ createdAt }) => !planAllows(account, "developerApi", { createdAt })) },
        docs: { api: docsUrl("/developers/overview", locale), webhooks: docsUrl("/developers/webhooks", locale) },
      }}
    />
  );
}
