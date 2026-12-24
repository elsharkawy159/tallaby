/**
 * Grids and bentos leave no empty cell (2026-12-15, card re-shoot): the
 * category grid and bento (`collection-grid`, `layout: grid`, `grid-rail`,
 * `bento`) and the features bento fill every row for any number of tiles, at
 * every width; a short product row and a short brand row share the row
 * instead of leaving empty slots. The sections write the spans as
 * custom properties; this test places the tiles the way CSS grid's sparse
 * auto-placement does and checks that every row is full.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { kitSections, type KitBlock, type KitSection } from "../index";
import { collectionGrid } from "./collection-grid";
import { features } from "./features";
import { brands } from "./brands";
import { productsGrid } from "./products-grid";

const place = kitSections("t");

function draw(section: KitSection, settings: Record<string, unknown>, blocks: KitBlock[] = []) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext("en", "bare"));
}

type Tile = { cols: number; rows: number };

/** CSS grid's sparse auto-placement of `tiles` on `columns`; returns the rows that have an empty cell. */
function holes(columns: number, tiles: Tile[]): number[] {
  const taken: boolean[][] = [];
  const free = (row: number, col: number, t: Tile) => {
    if (col + t.cols > columns) return false;
    for (let r = row; r < row + t.rows; r++) for (let c = col; c < col + t.cols; c++) if (taken[r]?.[c]) return false;
    return true;
  };
  let row = 0;
  let col = 0;
  for (const t of tiles) {
    const span = Math.min(t.cols, columns);
    const tile = { cols: span, rows: t.rows };
    while (!free(row, col, tile)) {
      col += 1;
      if (col + span > columns) {
        col = 0;
        row += 1;
      }
    }
    for (let r = row; r < row + tile.rows; r++) for (let c = col; c < col + span; c++) (taken[r] ??= [])[c] = true;
    col += span;
  }
  const empty: number[] = [];
  taken.forEach((cells, r) => {
    for (let c = 0; c < columns; c++) if (!cells[c]) {
      empty.push(r);
      break;
    }
  });
  return empty;
}

const vars = (html: string, cls: string): Record<string, number> => {
  const tag = html.match(new RegExp(`<[a-z]+ class="${cls}[^"]*"[^>]*>`))?.[0] ?? "";
  const style = tag.match(/style="([^"]*)"/)?.[1] ?? "";
  return Object.fromEntries([...style.matchAll(/--([\w-]+):\s*(\d+)/g)].map(([, k, v]) => [k!, Number(v)]));
};

describe("the category grid and bento fill every row", () => {
  /** Columns at 700px per `columns` (the grid's own steps), and on a phone. */
  const TABLET: Record<number, number> = { 2: 2, 3: 3, 4: 2, 5: 3, 6: 3, 7: 4, 8: 4 };
  const grid = collectionGrid({ layout: "bento" });
  /** The drawn tiles at one width (`p`, `t` or `w`): a bento's first tile and the `cg__item--fill` tile take the section's spans, the rest one cell. */
  const tilesAt = (html: string, v: Record<string, number>, at: "p" | "t" | "w", bento: boolean): Tile[] =>
    [...html.matchAll(/<li class="cg__item( cg__item--fill)?"/g)].map((m, i) =>
      bento && i === 0 ? { cols: v[`cg-b${at}`]!, rows: v[`cg-r${at}`]! } : { cols: m[1] ? v[`cg-f${at}`]! : 1, rows: 1 },
    );

  for (const shape of ["square", "circle"] as const) {
    for (let columns = 2; columns <= 8; columns++) {
      for (const layout of ["grid", "grid-rail", "bento"] as const) {
        it(`${layout}, ${shape}, ${columns} across: 1 to 8 categories leave no empty cell`, () => {
          let checked = 0;
          for (let limit = 1; limit <= 8; limit++) {
            const { html } = draw(layout === "bento" ? grid : collectionGrid(), { layout, columns, shape, categories: { source: "all", limit } });
            const n = html.match(/<li class="cg__item/g)?.length ?? 0;
            if (n !== limit) continue;
            checked += 1;
            const v = vars(html, `cg cg--${layout}`);
            const bento = layout === "bento";
            const where = `${limit} categories`;
            const phone = shape === "circle" && (bento || columns !== 2) ? 3 : 2;
            expect([v["cg-cp"], v["cg-ct"], v["cg-cw"]], where).toEqual([phone, TABLET[columns], columns]);
            // Round tiles in a grid wrap in centred rows (flex), keeping their size.
            if (shape === "circle" && !bento) continue;
            // A grid-rail swipes on a phone.
            if (layout !== "grid-rail") expect(holes(phone, tilesAt(html, v, "p", bento)), `${where}, phone`).toEqual([]);
            expect(holes(TABLET[columns]!, tilesAt(html, v, "t", bento)), `${where}, tablet`).toEqual([]);
            expect(holes(columns, tilesAt(html, v, "w", bento)), `${where}, computer`).toEqual([]);
          }
          expect(checked).toBeGreaterThanOrEqual(5);
        });
      }
    }
  }

  it("the CSS picks the spans per width and centres short rows of round tiles; rails and panels carry none", () => {
    for (const rule of [
      ".cg { --cg-gap: clamp(10px, 1.6vw, 24px); --cg-c: var(--cg-cp); --cg-b: var(--cg-bp); --cg-r: 1; --cg-f: var(--cg-fp); }",
      "@media (min-width: 700px) { .cg { --cg-c: var(--cg-ct); --cg-b: var(--cg-bt); --cg-r: var(--cg-rt); --cg-f: var(--cg-ft); } }",
      "@media (min-width: 1000px) { .cg--cols-3, .cg--cols-4, .cg--cols-5, .cg--cols-6 { --cg-c: var(--cg-cw); --cg-b: var(--cg-bw); --cg-r: var(--cg-rw); --cg-f: var(--cg-fw); } }",
      "@media (min-width: 1100px) { .cg--cols-7, .cg--cols-8 {",
      ".cg__item--fill { grid-column: span var(--cg-f); }",
      ".cg--bento .cg__item:first-child { grid-column: span var(--cg-b, 2); grid-row: span var(--cg-r, 1); }",
      ".cg--grid.cg--round .cg__list { display: flex; flex-wrap: wrap; justify-content: center;",
    ]) {
      expect(grid.css, rule).toContain(rule);
    }
    for (const layout of ["rail", "panels"]) {
      const { html } = draw(grid, { layout, columns: 4 });
      expect(html, layout).not.toContain("--cg-");
      expect(html, layout).not.toContain("cg__item--fill");
    }
  });

  it("the last tile takes the height of its row: its photo never makes the row taller, and only a tile alone has a height of its own", () => {
    expect(grid.css).toContain(".cg:not(.cg--round) .cg__item--fill img { position: absolute; inset: 0; }");
    expect(grid.css).toContain("--own: max(0, var(--cg-f) - var(--cg-c) + 1); min-block-size: calc(var(--own) * clamp(160px, 22vw, 280px)); }");
  });

  it("fillRows: false keeps the source from before, for Tallaby Classic's captured build", () => {
    const before = collectionGrid({ fillRows: false });
    expect(before.markup).not.toContain("bn_");
    expect(before.markup).not.toContain("cg__item--fill");
    expect(before.css).not.toContain("--cg-");
    // The filled CSS drops only the fixed spans it replaces.
    const fixed = [".cg--bento .cg__item:first-child { grid-column: span 2; }", ".cg--bento .cg__item:first-child { grid-row: span 2; }", ".cg--grid.cg--round:not(.cg--cols-2) .cg__list, "];
    for (const rule of fixed) {
      expect(before.css).toContain(rule);
      expect(grid.css).not.toContain(rule);
    }  });
});

describe("the features bento fills every row", () => {
  const section = features();
  const HEAD = { eyebrow: "Before you order", heading: "Shop with us", button: "About us", link: "/about" };
  const points = (n: number): KitBlock[] => Array.from({ length: n }, (_, i) => ({ type: "feature", settings: { title: `Point ${i + 1}`, line: "A line." } }));

  for (const head of [true, false]) {
    it(`${head ? "with" : "without"} the heading tile: 1 to 7 points leave no empty cell`, () => {
      for (let n = 1; n <= 7; n++) {
        const { html } = draw(section, { layout: "bento", ...(head ? HEAD : {}) }, points(n));
        expect(html.match(/class="ft__item"/g)?.length, `${n} points`).toBe(n);
        const v = vars(html, "ft__list");
        // 700px: two columns, the tile on a row of its own.
        const two: Tile[] = [...(head ? [{ cols: 2, rows: 1 }] : []), ...points(n).map((_, i) => ({ cols: i === n - 1 ? v["ft-f2"]! : 1, rows: 1 }))];
        expect(holes(2, two), `${n} points, 2 across`).toEqual([]);
        // 900px: three columns, the tile two wide, the 4th child (after a tile) two wide, the last point its span.
        const three: Tile[] = [
          ...(head ? [{ cols: 2, rows: 1 }] : []),
          ...points(n).map((_, i) => ({ cols: head && i === 2 ? 2 : i === n - 1 ? v["ft-f3"]! : 1, rows: 1 })),
        ];
        expect(holes(3, three), `${n} points, 3 across`).toEqual([]);
      }
    });
  }

  it("the CSS reads the spans", () => {
    expect(section.css).toContain(".ft--bento .ft__item:last-child { grid-column: span var(--ft-f2, 1); }");
    expect(section.css).toContain(".ft--bento .ft__item:last-child { grid-column: span var(--ft-f3, 1); }");
  });
});

describe("a short product row grows instead of leaving empty slots (as F-143j for the tree rails)", () => {
  const grid = productsGrid();
  const classOf = (html: string) => html.match(/<section class="(pg [^"]*)"/)?.[1] ?? "";

  for (const layout of ["grid", "rail", "grid-rail"]) {
    it(`${layout}: fewer products than columns (two at least) show that many across`, () => {
      for (let columns = 2; columns <= 6; columns++) {
        for (let limit = 1; limit <= 6; limit++) {
          const { html } = draw(grid, { layout, columns, items: { source: "newest", limit } });
          const n = html.match(/class="pg__item"/g)?.length ?? 0;
          expect(n, `${columns} across, ${limit} products`).toBe(limit);
          const fit = classOf(html).match(/pg--fit-(\d)/)?.[1];
          expect(fit, `${layout}, ${columns} across, ${n} products`).toBe(n > 1 && n < columns ? String(n) : undefined);
        }
      }
    });
  }

  it("the CSS lays out every fit it can draw, 4 across at most below 1200px", () => {
    // Two or three grow, but never into cards far bigger than the rows around them (owner, 2026-12-24).
    for (const n of [2, 3]) expect(grid.css).toContain(`.pg--fit-${n} .pg__list { grid-template-columns: repeat(${n}, minmax(0, 20rem)); }`);
    expect(grid.css).toMatch(/\.pg--rail\.pg--fit-3 \.pg__item \{[^}]*max-inline-size: 20rem; \}/);
    const wide = grid.css.slice(grid.css.lastIndexOf("@media (min-width: 1200px) {"));
    for (const n of [4, 5]) expect(wide).toContain(`.pg--fit-${n} .pg__list { grid-template-columns: repeat(${n}, minmax(0, 1fr)); }`);
    expect(grid.css).toContain(".pg--rail.pg--fit-3 .pg__item");
  });

  it("fitShortRows: false keeps the source from before, for Tallaby Classic's captured build", () => {
    const before = productsGrid({ fitShortRows: false });
    expect(before.markup).not.toContain("pg--fit");
    expect(grid.css.startsWith(before.css)).toBe(true);
  });
});

describe("fewer brands than columns share the row", () => {
  const section = brands();
  const blocks = (n: number): KitBlock[] => Array.from({ length: n }, (_, i) => ({ type: "brand", settings: { name: `Brand ${i + 1}` } }));
  it("tiles, 6 across: 1 to 8 brands", () => {
    for (let n = 1; n <= 8; n++) {
      const { html } = draw(section, { layout: "tiles", columns: 6 }, blocks(n));
      const across = html.match(/<section class="bd [^"]*bd--c(\d)/)?.[1];
      expect(across, `${n} brands`).toBe(String(n > 1 && n < 6 ? n : 6));
    }
  });
});
