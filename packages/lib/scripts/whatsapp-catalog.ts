/**
 * Writes docs/whatsapp-messages.md (every WhatsApp message Tallaby sends or
 * pre-fills). Run after changing any message: pnpm --filter @workspace/lib whatsapp:catalog
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { REPO_ROOT, WHATSAPP_CATALOG_COUNTS, WHATSAPP_CATALOG_FILE, buildWhatsAppCatalog, loadAppMessageBuilders } from "./whatsapp-catalog.lib";

writeFileSync(path.join(REPO_ROOT, WHATSAPP_CATALOG_FILE), buildWhatsAppCatalog(await loadAppMessageBuilders()));
const { templates, replies, manual } = WHATSAPP_CATALOG_COUNTS;
console.log(`Wrote ${WHATSAPP_CATALOG_FILE}: ${templates} templates, ${replies} replies, ${manual} manual messages.`);
