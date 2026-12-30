import { cn } from "@workspace/ui/lib/utils";

/* The seller dashboard's table (apps/dashboard/components/seller-ui/responsive-table.tsx), without links on whole rows. */

/** On a phone `title` and `end` share a card's first line; the rest stand under it, their header above the value: two or three a line, or `wide` alone. */
type PhoneSlot = "title" | "end" | "half" | "third" | "wide";

/** A cell that is null has nothing to say: a dash in the table, left out of a phone's card. */
export type Column<Row> = { key: string; header: string; cell: (row: Row) => React.ReactNode; phone: PhoneSlot; className?: string; /** Stands in for the header's words, such as a sort button. */ head?: React.ReactNode; sorted?: "ascending" | "descending" };

const PHONE: Record<PhoneSlot, string> = {
  title: "max-[720px]:col-span-7 max-[720px]:col-start-1 max-[720px]:row-start-1 max-[720px]:text-sm",
  end: "max-[720px]:col-span-5 max-[720px]:col-start-8 max-[720px]:row-start-1 max-[720px]:justify-self-end",
  half: "max-[720px]:col-span-6",
  third: "max-[720px]:col-span-4",
  wide: "max-[720px]:col-span-12",
};

/** A table that becomes a card per row up to 720px, with no sideways scroll. The roles are written out because `display` drops them. */
export function DataTable<Row>({ columns, rows, label, dense = false }: { columns: Column<Row>[]; rows: Row[]; label: string; /** Lower rows, to see more of them at once. */ dense?: boolean }) {
  return (
    <div className="min-[721px]:overflow-x-auto">
      <table role="table" aria-label={label} className="w-full border-collapse text-[13px] max-[720px]:block">
        <thead role="rowgroup" className="max-[720px]:sr-only">
          <tr role="row">
            {columns.map(({ key, header, head, sorted }) => (
              <th key={key} role="columnheader" scope="col" aria-sort={sorted} className="border-y border-(--s-line-soft) bg-(--s-surface-2) px-3 py-2 text-start text-xs font-semibold whitespace-nowrap text-(--s-subtle) first:ps-(--s-pad-card) last:pe-(--s-pad-card)">
                {head ?? header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-[720px]:flex max-[720px]:flex-col max-[720px]:gap-2 max-[720px]:p-3 max-[720px]:pt-0">
          {rows.map((row, index) => (
            // By place: the rows hold no state, and a key reaches the browser.
            <tr
              key={index}
              role="row"
              className="border-b border-(--s-line-soft) last:border-b-0 min-[721px]:hover:bg-(--s-tint) max-[720px]:grid max-[720px]:grid-cols-12 max-[720px]:gap-x-2 max-[720px]:gap-y-1.5 max-[720px]:rounded-(--s-r-field) max-[720px]:border! max-[720px]:border-(--s-line) max-[720px]:bg-(--s-surface) max-[720px]:p-3"
            >
              {columns.map(({ key, header, cell, phone, className }) => {
                const content = cell(row);
                return (
                  <td key={key} role="cell" className={cn("px-3 text-(--s-text) first:ps-(--s-pad-card) last:pe-(--s-pad-card) max-[720px]:min-w-0 max-[720px]:p-0!", dense ? "py-0.5" : "py-2.5", PHONE[phone], content === null && "max-[720px]:hidden", className)}>
                    {phone !== "title" && phone !== "end" && (
                      <span aria-hidden className="block text-xs font-normal whitespace-normal text-(--s-subtle) min-[721px]:hidden">
                        {header}
                      </span>
                    )}
                    {content ?? "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
