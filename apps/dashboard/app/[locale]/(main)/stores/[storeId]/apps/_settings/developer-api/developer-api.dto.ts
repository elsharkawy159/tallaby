import { z } from "zod";
import { createApiKeySchema, type ApiKeySummary } from "@workspace/lib/agents/api-keys";
import type { WebhookDelivery, WebhookSummary, WebhookUrlProblem } from "@workspace/lib/webhooks";

/** Store › Apps › API and webhooks (ROADMAP.md F-17d): inputs, results and limits. Safe in client components. */

/** How long a new key works, in days; null = until it is stopped. */
export const KEY_EXPIRY_DAYS = [30, 90, 365] as const;
export type KeyExpiryDays = (typeof KEY_EXPIRY_DAYS)[number] | null;

/** The server works out the date itself. */
export const createKeyInputSchema = createApiKeySchema.omit({ expiresAt: true }).extend({
  expiresInDays: z.literal([...KEY_EXPIRY_DAYS]).nullable(),
});

/** A key, webhook or delivery id from the client. */
export const idSchema = z.uuid();

/** Error keys live under `developerApi.errors`. */
export type DeveloperApiError =
  | "invalidInput"
  | "invalidUrl"
  | "limitReached"
  | "notAvailable"
  | "notFound"
  | "readOnly"
  | "rateLimited"
  | "testLimit"
  | "webhookOff"
  | "inProgress"
  | "planRequired"
  | "generic";

export type DeveloperApiResult<T> =
  | { success: true; data: T }
  /** `problem` comes with `invalidUrl`. */
  | { success: false; error: DeveloperApiError; problem?: WebhookUrlProblem };

/** What the receiver answered (`responseBody`) stays on the server: the screen shows the status only. */
export type DeliveryRow = Omit<WebhookDelivery, "responseBody">;

export type DeveloperApiScreen = {
  limits: { perMinute: number; perDay: number; changesPerMinute: number };
  /** null: the list couldn't be read. */
  keys: ApiKeySummary[] | null;
  webhooks: { state: "ready"; list: WebhookSummary[] } | { state: "not_available" } | { state: "error" };
  /** The plan has no API and webhooks (F-204). `paused`: a key or webhook made on Pro stopped with it. */
  locked: false | { paused: boolean };
  docs: { api: string; webhooks: string };
};
