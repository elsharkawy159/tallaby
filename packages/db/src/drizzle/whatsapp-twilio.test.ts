import { readFileSync } from "node:fs";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { whatsappInbound, whatsappMessages, whatsappSettings, whatsappTemplates } from "./schema";

const SQL = readFileSync(new URL("../../migrations/0194_whatsapp_twilio.sql", import.meta.url), "utf8");

describe("0194 whatsapp twilio", () => {
  it("is additive and guarded", () => {
    expect(SQL).not.toMatch(/DROP TABLE|DELETE FROM|TRUNCATE/i);
    for (const t of ["whatsapp_settings", "whatsapp_messages", "whatsapp_inbound", "whatsapp_templates"])
      expect(SQL).toMatch(new RegExp(`ALTER TABLE public\.${t} ADD COLUMN IF NOT EXISTS provider`));
    expect(SQL).toMatch(/twilio_fee_micros integer NOT NULL DEFAULT 5000/);
    expect(SQL).toMatch(/provider_fee_micros integer NOT NULL DEFAULT 0/);
    expect(SQL).toMatch(/PRIMARY KEY \(provider, name, language\)/);
  });
  it("mirrors the schema", () => {
    expect(whatsappSettings.provider.default).toBe("twilio");
    expect(whatsappSettings.twilioFeeMicros.default).toBe(5000);
    expect(whatsappMessages.provider.default).toBe("meta");
    expect(whatsappMessages.providerFeeMicros.default).toBe(0);
    expect(whatsappInbound.provider.default).toBe("meta");
    expect(getTableConfig(whatsappTemplates).primaryKeys[0]!.columns.map((c) => c.name)).toEqual(["provider", "name", "language"]);
    expect(whatsappTemplates.contentSid.name).toBe("content_sid");
  });
});
