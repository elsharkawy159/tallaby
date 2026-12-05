/**
 * One-off: delete the guests and carts Meta's crawler made through Tallaby
 * Souq's buy links on 2026-12-04/05 (ROADMAP.md F-118e).
 *
 * Dry run by default: saves every matching row to a new backup file, then
 * deletes inside a transaction that is ROLLED BACK. `--apply` deletes only the
 * guests of that backup file that still match, after the owner's approval.
 * Logs counts only.
 *
 * Usage (from packages/db):
 *   node --env-file=.env scripts/delete-crawler-carts-2026-12-04.mjs <backup.json>
 *   node --env-file=.env scripts/delete-crawler-carts-2026-12-04.mjs <backup.json> --apply
 */
import { readFileSync, writeFileSync } from "node:fs";
import postgres from "postgres";

const file = process.argv[2];
const apply = process.argv.includes("--apply");
if (!file || file.startsWith("--") || !process.env.DATABASE_URL) {
  console.error("Pass a backup file path and set DATABASE_URL.");
  process.exit(1);
}
const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });

class Rollback extends Error {}

/** The crawler's guests: one untouched one-product cart, and no other row anywhere that names them. */
async function matching(tx) {
  const refs = await tx`
    select c.conrelid::regclass::text as tbl, quote_ident(a.attname) as col
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.users'::regclass
      and not (c.conrelid = 'public.carts'::regclass and a.attname = 'user_id')`;
  const noOtherRows = refs.map((r) => `and not exists (select 1 from ${r.tbl} x where x.${r.col} = u.id)`).join("\n");
  return tx.unsafe(`
    select u.id as user_id, c.id as cart_id
    from users u join carts c on c.user_id = u.id
    where c.status = 'active' and c.store_id is not null and c.reminder_sent_at is null
      and c.created_at >= '2026-12-04 02:00+00' and c.created_at < '2026-12-05 00:38:35+00'
      and u.is_guest and u.phone is null and u.email like 'guest\_%@temp.local'
      and u.created_at between c.created_at - interval '2 seconds' and c.created_at
      and c.last_activity < c.created_at + interval '5 seconds'
      and (select count(*) from carts c2 where c2.user_id = u.id) = 1
      and (select count(*) from cart_items i where i.cart_id = c.id) = 1
      and not exists (select 1 from orders o where o.cart_id = c.id)
      and not exists (select 1 from store_checkout_leads l where l.cart_id = c.id)
      and not exists (select 1 from auth.users au where au.id = u.id)
      ${noOtherRows}`);
}

async function counts(tx) {
  const [row] = await tx`select
    (select count(*)::int from users) as users, (select count(*)::int from carts) as carts,
    (select count(*)::int from carts where status = 'active') as active_carts,
    (select count(*)::int from cart_items) as cart_items, (select count(*)::int from orders) as orders,
    (select count(*)::int from store_checkout_leads) as leads`;
  return row;
}

try {
  await sql.begin(async (tx) => {
    await tx`set local statement_timeout = '120s'`;
    await tx`set local lock_timeout = '5s'`;
    let rows = await matching(tx);
    if (apply) {
      const saved = new Set(JSON.parse(readFileSync(file, "utf8")).users.map((u) => u.id));
      rows = rows.filter((r) => saved.has(r.user_id));
      console.log("in the backup:", saved.size, "still matching:", rows.length);
    }
    const userIds = rows.map((r) => r.user_id);
    const cartIds = rows.map((r) => r.cart_id);
    if (!apply) {
      const backup = {
        users: await tx`select * from users where id = any(${userIds}::uuid[])`,
        carts: await tx`select * from carts where id = any(${cartIds}::uuid[])`,
        cart_items: await tx`select * from cart_items where cart_id = any(${cartIds}::uuid[])`,
      };
      writeFileSync(file, JSON.stringify(backup), { flag: "wx" });
      console.log("backed up:", backup.users.length, "guests,", backup.carts.length, "carts,", backup.cart_items.length, "lines");
      const [value] = await tx`select round(sum(quantity * price::numeric))::int as v from cart_items where cart_id = any(${cartIds}::uuid[])`;
      console.log("value:", value.v);
    }
    const before = await counts(tx);
    const deleted = await tx`delete from users where id = any(${userIds}::uuid[]) and is_guest returning id`;
    const after = await counts(tx);
    console.log("before:", before, "\nafter:", after, "\nguests deleted:", deleted.length);
    const n = userIds.length;
    const exact =
      deleted.length === n && before.users - after.users === n && before.carts - after.carts === n &&
      before.cart_items - after.cart_items === n && before.orders === after.orders && before.leads === after.leads;
    if (!exact) throw new Error("The counts don't add up: rolled back, nothing deleted.");
    if (!apply) throw new Rollback();
  });
  console.log("APPLIED");
} catch (error) {
  if (error instanceof Rollback) console.log("DRY RUN: rolled back, nothing deleted.");
  else {
    console.error(error.message);
    process.exitCode = 1;
  }
} finally {
  await sql.end();
}
