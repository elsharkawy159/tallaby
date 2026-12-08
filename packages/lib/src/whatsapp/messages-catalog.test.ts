import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  REPO_ROOT,
  WHATSAPP_CATALOG_COMMAND,
  WHATSAPP_CATALOG_FILE,
  WHATSAPP_CATALOG_JSON_FILE,
  WHATSAPP_TEMPLATE_TRIGGERS,
  buildWhatsAppCatalog,
  buildWhatsAppCatalogJson,
  loadAppMessageBuilders,
} from "../../scripts/whatsapp-catalog.lib";
import { WHATSAPP_MESSAGES_CATALOG } from "./messages-catalog";
import { WHATSAPP_FOOTER, WHATSAPP_TEMPLATE_LIST } from "./templates.lib";

/** Line numbers in `file:line` source links move with unrelated edits; the text is what must match. */
const withoutLineNumbers = (doc: string) => doc.replace(/\r\n/g, "\n").replace(/(`[^`\s]+\.(?:ts|tsx|json)):\d+`/g, "$1`");

describe("WhatsApp messages catalog", () => {
  it("has a recipient and trigger for every template", () => {
    for (const template of WHATSAPP_TEMPLATE_LIST) {
      const entry = (WHATSAPP_TEMPLATE_TRIGGERS as Record<string, { recipient: string; trigger: string } | undefined>)[template.name];
      expect(entry?.trigger, `${template.name} has no trigger in scripts/whatsapp-catalog.lib.ts`).toBeTruthy();
      expect(entry?.recipient).toBeTruthy();
    }
  });

  it("is up to date", async () => {
    const doc = readFileSync(path.join(REPO_ROOT, WHATSAPP_CATALOG_FILE), "utf8");
    if (withoutLineNumbers(doc) !== withoutLineNumbers(buildWhatsAppCatalog(await loadAppMessageBuilders()))) {
      throw new Error(`${WHATSAPP_CATALOG_FILE} is stale: run ${WHATSAPP_CATALOG_COMMAND}`);
    }
  });

  it("has an up-to-date JSON copy for the preview page", async () => {
    const json = readFileSync(path.join(REPO_ROOT, WHATSAPP_CATALOG_JSON_FILE), "utf8").replace(/\r\n/g, "\n");
    if (json !== buildWhatsAppCatalogJson(await loadAppMessageBuilders())) {
      throw new Error(`${WHATSAPP_CATALOG_JSON_FILE} is stale: run ${WHATSAPP_CATALOG_COMMAND}`);
    }
  });

  it("shows every message with a sample and no footer (Twilio drops it)", () => {
    const { messages } = WHATSAPP_MESSAGES_CATALOG;
    expect(new Set(messages.map((m) => m.id)).size).toBe(messages.length);
    for (const message of messages) {
      if (message.excerpt) continue;
      expect(message.variants.length, message.id).toBeGreaterThan(0);
      for (const variant of message.variants) {
        expect(variant.ar ?? variant.en, message.id).toBeTruthy();
        for (const copy of [variant.ar, variant.en]) {
          if (copy) expect(copy.text, message.id).not.toContain(WHATSAPP_FOOTER);
        }
      }
    }
  });
});
