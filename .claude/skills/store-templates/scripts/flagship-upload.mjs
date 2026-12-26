// Uploads the flagship themes' pictures to the public `library-media` bucket, folder `editions/<key>/`.
// THE OWNER RUNS THIS (it writes to production storage). It never overwrites: a file that exists is skipped.
//
//   SUPABASE_SERVICE_ROLE_KEY=... node .claude/skills/store-templates/scripts/flagship-upload.mjs [key,key] [--dry]
//
// The files are the WebP pictures flagship-preview.mjs made in <temp>/tallaby-flagship/<key>/assets.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const HOST = fs.readFileSync(path.join(ROOT, "packages/store-sections/src/templates/editions/media.ts"), "utf8").match(/EDITION_MEDIA_HOST = "([^"]+)"/)[1];
const OUT = path.join(os.tmpdir(), "tallaby-flagship");
const dry = process.argv.includes("--dry");
const only = process.argv.slice(2).find((arg) => !arg.startsWith("--"))?.split(",");
// eslint-disable-next-line turbo/no-undeclared-env-vars -- local tool, given on the command line
const token = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!dry && !token) throw new Error("Set SUPABASE_SERVICE_ROLE_KEY, or pass --dry");

let sent = 0;
for (const key of only ?? fs.readdirSync(OUT)) {
  const folder = path.join(OUT, key, "assets");
  if (!fs.existsSync(folder)) continue;
  for (const file of fs.readdirSync(folder).filter((name) => name.endsWith(".webp"))) {
    const target = `library-media/editions/${key}/${file}`;
    if (dry) {
      console.log("would upload", target);
      continue;
    }
    const answer = await fetch(`https://${HOST}/storage/v1/object/${target}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "image/webp", "cache-control": "max-age=31536000", "x-upsert": "false" },
      body: fs.readFileSync(path.join(folder, file)),
    });
    if (answer.ok) sent++;
    else console.log(/exists|Duplicate/i.test(await answer.text()) ? "exists, skipped" : `FAILED ${answer.status}`, target);
  }
}
console.log(`${sent} uploaded`);
