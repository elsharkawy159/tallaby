import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The database is a fake that records each statement of the Meta status
// transaction and never connects; the SQL itself runs in outbox.integration.test.ts.
const fake = vi.hoisted(() => {
  const state = { queries: [] as unknown[] };
  const tx = { execute: async (query: unknown) => (state.queries.push(query), []) };
  return { state, db: { transaction: async <T,>(fn: (t: typeof tx) => Promise<T>) => fn(tx) } };
});
vi.mock("@workspace/db", async (importOriginal) => ({ ...(await importOriginal<typeof import("@workspace/db")>()), db: fake.db }));
vi.mock("./settings.server", () => ({ getWhatsAppSettings: async () => null }));

import { getWhatsAppConfig } from "./graph.server";
import { handleWhatsAppWebhook } from "./webhook.server";

const config = getWhatsAppConfig({
  WHATSAPP_ACCESS_TOKEN: "token-secret",
  WHATSAPP_PHONE_NUMBER_ID: "123456789012",
  WHATSAPP_WABA_ID: "987654321098",
  WHATSAPP_APP_SECRET: "app-secret",
  WHATSAPP_VERIFY_TOKEN: "verify",
  WHATSAPP_PAYLOAD_SECRET: createHash("sha256").update("payload").digest("hex"),
} as NodeJS.ProcessEnv)!;
const ID = "0b8e2a36-6c1f-4f7e-9a51-2a8f1d3c4b5e";
const dialect = new PgDialect();
const selectText = (i = 0) => dialect.sqlToQuery(fake.state.queries[i] as SQL).sql.replace(/\s+/g, " ");

const body = (status: Record<string, unknown>) => ({
  object: "whatsapp_business_account",
  entry: [
    {
      changes: [
        {
          field: "messages",
          value: { messaging_product: "whatsapp", metadata: { phone_number_id: "123456789012" }, statuses: [status] },
        },
      ],
    },
  ],
});

describe("Meta status match (final review)", () => {
  beforeEach(() => {
    fake.state.queries = [];
  });

  it("matches Meta rows only, by wamid and by biz_opaque_callback_data", async () => {
    const summary = await handleWhatsAppWebhook(
      body({ id: "wamid.late", status: "failed", timestamp: "1700000000", recipient_id: "201000000001", biz_opaque_callback_data: ID }),
      config
    );
    expect(summary).toMatchObject({ statuses: 0 });
    expect(fake.state.queries).toHaveLength(1);
    expect(selectText()).toMatch(/WHERE provider = 'meta' AND \(wamid = \$1 OR \(wamid IS NULL AND id = \$2::uuid\)\)/);
  });

  it("filters on the provider without a callback id too", async () => {
    await handleWhatsAppWebhook(body({ id: "wamid.late", status: "read", timestamp: "1700000000", recipient_id: "201000000001" }), config);
    expect(selectText()).toMatch(/WHERE provider = 'meta' AND \(wamid = \$1 \)/);
  });
});
