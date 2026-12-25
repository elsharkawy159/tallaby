import type { ComponentType } from "react";

export interface DataTableFilterOption {
  value: string;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  /** A second line that tells two choices with the same name apart (`search` filters). */
  hint?: string;
}

interface DataTableFilterBase {
  /**
   * Column id in client mode; URL param key in server mode. For date ranges
   * in server mode the params are `${id}From` / `${id}To` (YYYY-MM-DD).
   */
  id: string;
  title: string;
}

export type DataTableFilter =
  | (DataTableFilterBase & {
      /** Multi-select popover (default). */
      type?: "multi";
      options: DataTableFilterOption[];
    })
  | (DataTableFilterBase & {
      /** Single-choice dropdown with an "All" entry. */
      type: "select";
      options: DataTableFilterOption[];
      allLabel?: string;
      /** What the page uses when the param is absent. Shown on the button; picking it drops the param. */
      defaultValue?: string;
    })
  | (DataTableFilterBase & {
      /** One choice out of a list too long to send: `search` asks the server as the admin types. */
      type: "search";
      /** Only the choices in the URL now, for their names. */
      options: DataTableFilterOption[];
      search: (term: string) => Promise<
        { success: true; data: DataTableFilterOption[] } | { success: false; error: string }
      >;
      placeholder?: string;
      allLabel?: string;
    })
  | (DataTableFilterBase & {
      type: "dateRange";
      /** `FilterBar` only: the page's own param names (`from`, `to`) instead of `${id}From` / `${id}To`. */
      params?: readonly [string, string];
    });

export interface DataTableSearchableColumn {
  id: string;
  title: string;
}

export interface DataTableServerOptions {
  /** Total rows matching the current filters (for page count + "of N"). */
  rowCount: number;
  /** Must match the `defaultPageSize` passed to `parseTableSearchParams`. */
  defaultPageSize?: number;
  /** Sort shown when the URL has none; must match the server default. */
  defaultSort?: { id: string; desc: boolean } | null;
  /** Placeholder for the server search box (param: `search`). */
  searchPlaceholder?: string;
}
