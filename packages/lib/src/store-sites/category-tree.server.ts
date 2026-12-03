import { type SQL } from "drizzle-orm";
import { db, sql } from "@workspace/db";

/**
 * The store category tree in SQL (0171, 0201), the same rules as
 * `category-tree.lib.ts`. The trigger keeps a whole branch in one store of one
 * seller, so a walk that starts from a checked category never leaves its store.
 * `UNION` (not `UNION ALL`) ends the walk even on a loop.
 */

type Executor = Pick<typeof db, "execute">;

/** Subquery: the ids of the category and everything inside it. Use as `inArray(column, categoryBranchIds(id))`. */
export function categoryBranchIds(categoryId: string): SQL {
  return sql`(
    WITH RECURSIVE branch AS (
      SELECT c.id FROM seller_product_categories c WHERE c.id = ${categoryId}::uuid
      UNION
      SELECT c.id FROM seller_product_categories c JOIN branch b ON c.parent_id = b.id
    )
    SELECT id FROM branch
  )`;
}

/**
 * Each category's chain, nearest first: `[id, parent, …, main]`. Unknown ids
 * are left out. One query for all of them.
 */
export async function loadCategoryChains(categoryIds: readonly string[], q: Executor = db): Promise<Map<string, string[]>> {
  const ids = [...new Set(categoryIds)];
  const chains = new Map<string, string[]>();
  if (!ids.length) return chains;
  const rows = (await q.execute(sql`
    WITH RECURSIVE up AS (
      SELECT c.id AS leaf, c.id, c.parent_id, 1 AS step
      FROM seller_product_categories c
      WHERE c.id IN (${sql.join(
        ids.map((id) => sql`${id}::uuid`),
        sql`, `,
      )})
      UNION
      SELECT up.leaf, p.id, p.parent_id, up.step + 1
      FROM up JOIN seller_product_categories p ON p.id = up.parent_id
      WHERE up.step < 10
    )
    SELECT leaf, id FROM up ORDER BY leaf, step
  `)) as unknown as Iterable<{ leaf: string; id: string }>;
  for (const { leaf, id } of rows) {
    const chain = chains.get(leaf);
    if (!chain) chains.set(leaf, [id]);
    else if (!chain.includes(id)) chain.push(id);
  }
  return chains;
}
