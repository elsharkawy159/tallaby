import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  REPO_ROOT,
  WHATSAPP_CATALOG_COMMAND,
  WHATSAPP_CATALOG_FILE,
  WHATSAPP_TEMPLATE_TRIGGERS,
  buildWhatsAppCatalog,
  loadAppMessageBuilders,
} from "../../scripts/whatsapp-catalog.lib";
import { WHATSAPP_TEMPLATE_LIST } from "./templates.lib";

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
});
