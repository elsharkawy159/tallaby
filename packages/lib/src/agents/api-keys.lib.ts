/**
 * API keys for the public REST API (ROADMAP.md F-17a, design
 * docs/superpowers/specs/2026-12-03-public-api-design.md). A key is an
 * `agent_tokens` row of kind `pat` under its own grant for one store (0133).
 * Pure; storage in api-keys.server.ts.
 */
import { z } from "zod";
import { type AgentScope, REQUIRED_SCOPE } from "./scopes.lib";

export const MAX_API_KEYS_PER_STORE = 10;
export const API_KEY_NAME_MAX = 100;

/** The built-in `oauth_clients` row every key's grant hangs on. Disabling it in the database stops every key. */
export const API_KEYS_CLIENT_ID = "tallaby_api_keys";

/**
 * The permissions a key can have: the assistants' scopes that the REST API
 * uses. `store.read` is always on; the rest start off.
 */
export const API_KEY_SCOPES = [
  "store.read",
  "customers.read",
  "products.write",
  "orders.write",
  "settings.write",
] as const satisfies readonly AgentScope[];

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const createApiKeySchema = z
  .object({
    name: z.string().trim().min(1).max(API_KEY_NAME_MAX),
    scopes: z
      .array(z.enum(API_KEY_SCOPES))
      .max(API_KEY_SCOPES.length)
      .default([])
      .transform((scopes): ApiKeyScope[] => API_KEY_SCOPES.filter((s) => s === REQUIRED_SCOPE || scopes.includes(s))),
    /** ISO 8601 with a time zone; null or missing = the key never expires. */
    expiresAt: z.iso.datetime({ offset: true }).nullish(),
  })
  .strict();

export type CreateApiKeyInput = z.input<typeof createApiKeySchema>;

export type ApiKeySummary = {
  id: string;
  name: string;
  scopes: ApiKeyScope[];
  createdAt: string;
  expiresAt: string | null;
  expired: boolean;
  lastUsedAt: string | null;
};
