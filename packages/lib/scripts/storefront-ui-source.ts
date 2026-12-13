/**
 * Regenerates src/i18n/storefront-ui-messages.generated.json, the store-host
 * English strings of apps/ecommerce/messages/en.json that the shared
 * storefront UI words job translates (ROADMAP.md F-144a):
 *
 *   pnpm --filter @workspace/lib storefront-ui:source
 *
 * Run it after changing a store-host string in en.json and commit the file
 * with that change; storefront-ui-source.lib.test.ts fails while it is stale.
 * The next fill run translates only the strings that are new or changed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flattenStorefrontMessages } from "../src/i18n/storefront-ui-source.lib";

const here = dirname(fileURLToPath(import.meta.url));
const EN = resolve(here, "../../../apps/ecommerce/messages/en.json");
const OUT = resolve(here, "../src/i18n/storefront-ui-messages.generated.json");

const words = flattenStorefrontMessages(JSON.parse(readFileSync(EN, "utf8")));
writeFileSync(OUT, `${JSON.stringify(words, null, 2)}\n`);
const chars = Object.values(words).reduce((sum, text) => sum + text.length, 0);
console.log(`storefront UI source: ${Object.keys(words).length} strings, ${chars} characters → ${OUT}`);
