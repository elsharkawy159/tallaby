import type { AppId } from "@workspace/apps";

/**
 * Apps that are dashboard settings now, not add-ons (F-192): their page under
 * Store settings. The App Center leaves them out and their old app addresses
 * redirect; the registry keeps them for tallaby.com.
 */
const MOVED_APPS = {
  ai_assistants: "connect-ai",
  developer_api: "api-keys",
} as const satisfies Partial<Record<AppId, string>>;

export type MovedApp = keyof typeof MOVED_APPS;

export function isMovedApp(id: string): id is MovedApp {
  return Object.hasOwn(MOVED_APPS, id);
}

export function movedAppHref(storeId: string, id: MovedApp): string {
  return `/stores/${storeId}/settings/${MOVED_APPS[id]}`;
}
