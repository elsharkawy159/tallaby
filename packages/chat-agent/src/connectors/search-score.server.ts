import { sql } from "@workspace/db";
import { exactPatterns, francoPattern, typoPatterns } from "./search-patterns.lib";
import type { SearchGroup } from "./store-connector.types";

/** How well a product fits the shopper's words, in SQL. One set of rules for every kind of store. */

export type SQL = ReturnType<typeof sql>;

export const textArray = (values: readonly string[]) => sql`ARRAY[${sql.join(values.map((value) => sql`${value}`), sql`, `)}]::text[]`;

/** `normalizeDocsSearch` in SQL, words parted by one space, a space at each end. */
export const searchTextSql = (value: SQL) =>
  sql`(' ' || regexp_replace(translate(lower(coalesce(${value}, '')), 'أإآٱةى٠١٢٣٤٥٦٧٨٩ًٌٍَُِّْـ', 'ااااهي0123456789'), '[^[:alnum:]ء-ي]+', ' ', 'g') || ' ')`;

/** Consonants only, for Franco: "جزمه سودا" is "جزم سد". */
export const skeletonSql = (text: SQL) => sql`translate(${text}, 'اويهئؤءطصضظذ', '      ')`;

/** Reads `s.title`, `s.category`, `s.options`, `s.description` and, when loose, `s.bones`. */
export function scoreSql(group: SearchGroup, loose: boolean): SQL {
  const exact = exactPatterns(group);
  const typos = loose ? typoPatterns(group) : [];
  const franco = loose ? francoPattern(group) : null;
  return sql`CASE
    ${exact.length ? sql`WHEN s.title LIKE ANY(${textArray(exact)}) THEN 10 WHEN s.category LIKE ANY(${textArray(exact)}) THEN 6 WHEN s.options LIKE ANY(${textArray(exact)}) THEN 6` : sql``}
    ${typos.length ? sql`WHEN s.title LIKE ANY(${textArray(typos)}) THEN 5` : sql``}
    ${franco ? sql`WHEN s.bones LIKE ${franco} THEN 4` : sql``}
    ${exact.length ? sql`WHEN s.description LIKE ANY(${textArray(exact)}) THEN 2` : sql``}
    WHEN false THEN 0 ELSE 0 END`;
}

type Scored = { score: number };

/** The exact search first. The slower one that forgives typos runs only when no product has every word in its name, category or options. */
export async function searchTwice<T extends Scored, Q extends { groups: SearchGroup[]; maxPrice?: number; limit: number }>(query: Q, read: (query: Q, loose: boolean) => Promise<T[]>): Promise<T[]> {
  const good = (rows: T[]) => rows.some((row) => row.score >= query.groups.length * 6);
  const exact = await read(query, false);
  if (!query.groups.length || good(exact)) return exact;
  // The store has it, only dearer: a "typo" would offer something else ("قلايه" is one letter from "غلايه").
  if (query.maxPrice !== undefined && good(await read({ ...query, maxPrice: undefined, limit: 1 }, false))) return exact;
  return read(query, true);
}
