import { z } from "zod";
import { createWebhookSchema, WEBHOOK_DELIVERY_STATUSES, WEBHOOK_DISABLED_REASONS, WEBHOOK_EVENTS, WEBHOOK_SEND_ERRORS, WEBHOOK_TEST_EVENT } from "@workspace/lib/webhooks";
import { createWebhook, deleteWebhook, getWebhook, listWebhooks, testWebhook, type WebhookResult } from "@workspace/lib/webhooks/server";
import { dateTimeSchema } from "@workspace/lib/store-api/common";
import { RestError, type RestStatus } from "../errors";
import { dataOf, defineRoute, type RestContext } from "../route";

/** Webhooks (ROADMAP.md F-17c). All of it needs `settings.write`: an address can hold a token of the receiver's. */

const TAG = "Webhooks";
const ID = "9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77";

type Failure = Extract<WebhookResult<unknown>, { success: false }>;

const ERRORS: Record<Failure["error"], [RestStatus, string]> = {
  not_available: [409, "Webhooks are not available yet."],
  not_found: [404, "There is no such webhook in this store."],
  invalid_input: [422, "The webhook is not valid."],
  invalid_url: [422, "url: must be a public https address on port 443, without a user name or password."],
  limit_reached: [409, "A store can have 5 webhooks. Delete one first."],
  rate_limited: [429, "Wait a minute before sending another test."],
  webhook_off: [409, "The webhook is off."],
  in_progress: [409, "It is being sent now."],
  plan_required: [403, "Webhooks are in the Pro plan."],
};

function dataOrThrow<T>(result: WebhookResult<T>): T {
  if (result.success) return result.data;
  const [status, message] = ERRORS[result.error];
  const details = result.problem ? { issues: [{ path: "url", message: result.problem }] } : status === 429 ? { retryAfter: 60 } : undefined;
  throw new RestError(status, result.error, message, details);
}

const ownerOf = (ctx: RestContext) => ({ sellerId: ctx.sellerId, storeId: ctx.storeId });

const webhookSchema = z.object({
  id: z.string(),
  url: z.string(),
  events: z.array(z.enum(WEBHOOK_EVENTS)),
  includeCustomer: z.boolean().describe("Orders are sent with the customer's name, phone and address."),
  enabled: z.boolean(),
  disabledReason: z.enum(WEBHOOK_DISABLED_REASONS).nullable().describe("failures: every delivery failed for 3 days. key_stopped: the key that added it was stopped."),
  disabledAt: dateTimeSchema.nullable(),
  failingSince: dateTimeSchema.nullable().describe("First failure since the last success."),
  lastAttemptAt: dateTimeSchema.nullable(),
  lastSuccessAt: dateTimeSchema.nullable(),
  lastStatus: z.number().int().nullable().describe("HTTP status of the last answer."),
  lastError: z.enum(WEBHOOK_SEND_ERRORS).nullable(),
  createdAt: dateTimeSchema,
});

const deliverySchema = z.object({
  id: z.string().describe("The same on every retry of one event. Keep it, to ignore an event you already handled."),
  type: z.enum([...WEBHOOK_EVENTS, WEBHOOK_TEST_EVENT]),
  resourceId: z.string().nullable(),
  status: z.enum(WEBHOOK_DELIVERY_STATUSES),
  attempts: z.number().int(),
  nextAttemptAt: dateTimeSchema.nullable(),
  lastAttemptAt: dateTimeSchema.nullable(),
  deliveredAt: dateTimeSchema.nullable(),
  responseStatus: z.number().int().nullable(),
  responseBody: z.string().nullable().describe("First 1 KB of your server's answer."),
  error: z.string().nullable(),
  durationMs: z.number().int().nullable(),
  createdAt: dateTimeSchema,
});

const exampleWebhook = {
  id: ID,
  url: "https://example.com/tallaby",
  events: ["order.created", "order.updated"],
  includeCustomer: false,
  enabled: true,
  disabledReason: null,
  disabledAt: null,
  failingSince: null,
  lastAttemptAt: null,
  lastSuccessAt: null,
  lastStatus: null,
  lastError: null,
  createdAt: "2026-12-03T09:30:00.000Z",
};

export const webhookRoutes = [
  defineRoute({
    method: "GET",
    path: "/webhooks",
    operationId: "listWebhooks",
    tag: TAG,
    summary: "List webhooks",
    description: "The store's webhooks, at most 5. The signing secret is never shown again.",
    scope: "settings.write",
    response: dataOf(z.array(webhookSchema)),
    examples: { response: { data: [exampleWebhook] } },
    run: async (ctx) => ({ body: { data: dataOrThrow(await listWebhooks(ownerOf(ctx))) } }),
  }),
  defineRoute({
    method: "POST",
    path: "/webhooks",
    operationId: "createWebhook",
    tag: TAG,
    summary: "Add a webhook",
    description:
      "Tallaby posts each chosen event to `url` as JSON: `{ id, type, createdAt, storeId, data }`, where `data` is what the API answers for that order or product. Check the `Tallaby-Signature` header with `secret`, which is shown only in this answer. Answer 2xx within 10 seconds; anything else is tried again after 1 and 5 minutes, half an hour, 2, 12 and 24 hours. `includeCustomer` needs the customers.read permission. When the key that added a webhook is stopped, the webhook goes off too.",
    scope: "settings.write",
    body: createWebhookSchema,
    response: dataOf(webhookSchema.extend({ secret: z.string().nullable().describe("The signing secret, only in the first answer: null when the request is repeated with the same Idempotency-Key.") })),
    status: 201,
    examples: {
      request: { url: "https://example.com/tallaby", events: ["order.created", "order.updated"], includeCustomer: false },
      response: { data: { ...exampleWebhook, secret: "tby_whsec_…" } },
    },
    logArgs: ({ body }) => ({ host: URL.canParse(body.url) ? new URL(body.url).hostname : "", events: body.events, includeCustomer: body.includeCustomer }),
    run: async (ctx, { body }) => {
      if (body.includeCustomer && !ctx.scopes.includes("customers.read")) {
        throw new RestError(403, "scope_missing", 'includeCustomer needs the "customers.read" permission.', { scope: "customers.read" });
      }
      const { webhook, secret } = dataOrThrow(await createWebhook({ ...ownerOf(ctx), userId: ctx.userId, grantId: ctx.grantId }, body));
      return { body: { data: { ...webhook, secret } }, ref: { webhookId: webhook.id } };
    },
    replay: async (ctx, ref) => ({ data: { ...dataOrThrow(await getWebhook(ownerOf(ctx), String(ref.webhookId))), secret: null } }),
  }),
  defineRoute({
    method: "DELETE",
    path: "/webhooks/{id}",
    operationId: "deleteWebhook",
    tag: TAG,
    summary: "Delete a webhook",
    description: "Nothing more is sent to it, waiting events included.",
    scope: "settings.write",
    response: dataOf(z.object({ id: z.string() })),
    examples: { response: { data: { id: ID } } },
    run: async (ctx, { id }) => ({ body: { data: dataOrThrow(await deleteWebhook(ownerOf(ctx), id)) } }),
  }),
  defineRoute({
    method: "POST",
    path: "/webhooks/{id}/test",
    operationId: "testWebhook",
    tag: TAG,
    summary: "Send a test",
    description: "Posts a `webhook.test` event now and answers with what your server said. `status` is delivered or failed. It isn't tried again. At most 5 a minute.",
    scope: "settings.write",
    response: dataOf(deliverySchema),
    examples: {
      response: {
        data: {
          id: "1d7a2c54-0c8e-4f2b-8b1e-2f6d9a3c5e10",
          type: "webhook.test",
          resourceId: null,
          status: "delivered",
          attempts: 1,
          nextAttemptAt: null,
          lastAttemptAt: "2026-12-03T09:31:00.000Z",
          deliveredAt: "2026-12-03T09:31:00.000Z",
          responseStatus: 200,
          responseBody: "ok",
          error: null,
          durationMs: 184,
          createdAt: "2026-12-03T09:31:00.000Z",
        },
      },
    },
    run: async (ctx, { id }) => ({ body: { data: dataOrThrow(await testWebhook(ownerOf(ctx), id)) } }),
  }),
];
