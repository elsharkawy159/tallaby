/**
 * Writes docs/whatsapp-messages.md and packages/lib/src/whatsapp/messages-catalog.generated.json
 * (every WhatsApp message Tallaby sends or pre-fills). Run after changing any
 * message: pnpm --filter @workspace/lib whatsapp:catalog
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import {
  REPO_ROOT,
  WHATSAPP_CATALOG_COUNTS,
  WHATSAPP_CATALOG_FILE,
  WHATSAPP_CATALOG_JSON_FILE,
  buildWhatsAppCatalog,
  buildWhatsAppCatalogJson,
  loadAppMessageBuilders,
} from "./whatsapp-catalog.lib";

const app = await loadAppMessageBuilders();
writeFileSync(path.join(REPO_ROOT, WHATSAPP_CATALOG_FILE), buildWhatsAppCatalog(app));
writeFileSync(path.join(REPO_ROOT, WHATSAPP_CATALOG_JSON_FILE), buildWhatsAppCatalogJson(app));
const { templates, replies, manual } = WHATSAPP_CATALOG_COUNTS;
console.log(`Wrote ${WHATSAPP_CATALOG_FILE} and ${WHATSAPP_CATALOG_JSON_FILE}: ${templates} templates, ${replies} replies, ${manual} manual messages.`);
