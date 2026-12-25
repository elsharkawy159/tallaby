/**
 * Shared look of `DataTable` and `AdminTable`: header, row height and the phone
 * layout. Under `sm` a row becomes a block: the first cell is its title and
 * every other cell is a "label  value" line; the header stays as a scrolling
 * strip of the sortable columns, so sorting still works.
 */
import { cn } from "@workspace/ui/lib/utils";

export const TABLE_CLASS = "max-sm:block";
export const HEADER_CLASS = "max-sm:block";
export const HEADER_ROW_CLASS =
  "hover:bg-transparent max-sm:flex max-sm:items-center max-sm:gap-1 max-sm:overflow-x-auto max-sm:px-2 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden";
/** Names cut themselves with `truncate`; `plaintext` makes an Arabic one lose its end, not its start. */
export const BODY_CLASS = "max-sm:block [&_.truncate]:text-left [&_.truncate]:[unicode-bidi:plaintext]";
export const ROW_CLASS = "max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3 max-sm:px-3 max-sm:py-2.5";
export const EMPTY_CELL_CLASS = "max-sm:block max-sm:w-full";

/** `keep`: shown in the phone strip too (sortable columns, the select-all box). */
export const headClass = (keep: boolean, className?: string) =>
  cn(
    "h-10 px-3 text-xs font-medium whitespace-nowrap text-muted-foreground",
    className,
    keep ? "max-sm:flex max-sm:w-auto max-sm:shrink-0 max-sm:items-center max-sm:px-1" : "max-sm:hidden",
  );

type CellRole = "check" | "title" | "line";

export const cellClass = (role: CellRole, className?: string) =>
  cn(
    "h-12 px-3 py-2",
    className,
    "max-sm:h-auto max-sm:max-w-none max-sm:px-0 max-sm:py-1 max-sm:whitespace-normal",
    role === "check" && "max-sm:w-auto max-sm:shrink-0",
    role === "title" && "max-sm:w-auto max-sm:min-w-0 max-sm:flex-1 max-sm:text-left",
    role === "line" && [
      "max-sm:flex max-sm:w-full max-sm:items-start max-sm:justify-between max-sm:gap-4 max-sm:text-right",
      // The row's buttons have no label; they stay on the right too.
      "[&:not([data-label])]:max-sm:justify-end",
      "data-[label]:max-sm:before:shrink-0 data-[label]:max-sm:before:text-xs data-[label]:max-sm:before:leading-5 data-[label]:max-sm:before:text-muted-foreground data-[label]:max-sm:before:content-[attr(data-label)]",
    ],
  );
