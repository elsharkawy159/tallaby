import { cn } from "@workspace/ui/lib/utils";

/* The seller dashboard's table (apps/dashboard/components/seller-ui/responsive-table.tsx), without links on whole rows. */

/** On a phone `title` and `end` share a card's first line; the rest take a line each with their header as the label. */
type PhoneSlot = "title" | "end" | "line";

export type Column<Row> = { key: string; header: string; cell: (row: Row) => React.ReactNode; phone?: PhoneSlot; className?: string };

const PHONE: Record<PhoneSlot, string> = {
  title: "max-[720px]:col-start-1 max-[720px]:row-start-1 max-[720px]:min-w-0 max-[720px]:text-sm",
  end: "max-[720px]:col-start-2 max-[720px]:row-start-1 max-[720px]:text-end",
  line: "max-[720px]:col-span-2 max-[720px]:flex max-[720px]:items-baseline max-[720px]:justify-between max-[720px]:gap-3",
};

/** A table that becomes a card per row up to 720px, with no sideways scroll. The roles are written out because `display` drops them. */
export function DataTable<Row>({ columns, rows, rowKey, label }: { columns: Column<Row>[]; rows: Row[]; rowKey: (row: Row) => string; label: string }) {
  return (
    <div className="min-[721px]:overflow-x-auto">
      <table role="table" aria-label={label} className="w-full border-collapse text-[13px] max-[720px]:block">
        <thead role="rowgroup" className="max-[720px]:sr-only">
          <tr role="row">
            {columns.map(({ key, header }) => (
              <th key={key} role="columnheader" scope="col" className="border-y border-(--s-line-soft) bg-(--s-surface-2) px-3 py-2 text-start text-xs font-semibold whitespace-nowrap text-(--s-subtle) first:ps-(--s-pad-card) last:pe-(--s-pad-card)">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-[720px]:flex max-[720px]:flex-col max-[720px]:gap-2.5 max-[720px]:p-3 max-[720px]:pt-0">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              role="row"
              className="border-b border-(--s-line-soft) last:border-b-0 min-[721px]:hover:bg-(--s-tint) max-[720px]:grid max-[720px]:grid-cols-[minmax(0,1fr)_auto] max-[720px]:items-center max-[720px]:gap-x-3 max-[720px]:gap-y-1.5 max-[720px]:rounded-(--s-r-field) max-[720px]:border! max-[720px]:border-(--s-line) max-[720px]:bg-(--s-surface) max-[720px]:p-3.5"
            >
              {columns.map(({ key, header, cell, phone = "line", className }) => (
                <td key={key} role="cell" className={cn("px-3 py-2.5 text-(--s-text) first:ps-(--s-pad-card) last:pe-(--s-pad-card) max-[720px]:p-0!", PHONE[phone], className)}>
                  {phone === "line" && (
                    <span aria-hidden className="shrink-0 text-xs text-(--s-subtle) min-[721px]:hidden">
                      {header}
                    </span>
                  )}
                  {cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
