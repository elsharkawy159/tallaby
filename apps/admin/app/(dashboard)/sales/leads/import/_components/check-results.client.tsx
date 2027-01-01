"use client";

import { Button } from "@workspace/ui/components/button";
import { ROW_RESULTS, type ColumnMapping, type ImportCounts, type RowOutcome, type RowResult, type SheetRow } from "@workspace/lib/sales/leads";
import { LEADS_COPY, reasonOf, RESULT_LABELS } from "../../../_lib/leads.copy";
import { rowsToSend, unreadContacts } from "../../_lib/import-plan.lib";

const text = LEADS_COPY.import.check;
/** Rows of each result that are shown; the file has the rest. */
const FIRST = 5;

export function Counts({ counts }: { counts: ImportCounts }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {ROW_RESULTS.map((result) => (
        <div key={result} className="rounded-xl border px-3 py-2.5">
          <dt className="text-xs text-muted-foreground">{RESULT_LABELS[result]}</dt>
          <dd className="text-xl font-bold tabular-nums">{counts[result].toLocaleString("en-US")}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What a check found, before anything is saved. */
export function CheckResults({ results, counts, rows, mapping, onDownload }: { results: RowResult[]; counts: ImportCounts; rows: SheetRow[]; mapping: ColumnMapping; onDownload: () => void }) {
  const sent = rowsToSend(rows, mapping);
  const unread = unreadContacts(sent, results);
  const left = results.filter(({ left }) => left?.length).length;
  const isRefused = results.some(({ result }) => result !== "new");
  const first = (result: RowOutcome) =>
    results.flatMap((found, at) => (found.result === result ? [{ ...found, cells: sent[at]!.cells }] : [])).slice(0, FIRST);

  return (
    <div className="space-y-5">
      <Counts counts={counts} />
      {counts.new === 0 && <p className="text-sm font-medium">{text.nothing}</p>}
      {counts.phoneOfMerchant > 0 && <p className="text-sm">{text.phoneOfMerchant(counts.phoneOfMerchant)}</p>}
      {left > 0 && <p className="text-sm">{text.left(left)}</p>}
      {isRefused && (
        <div className="space-y-1.5">
          <Button type="button" variant="outline" size="sm" onClick={onDownload}>
            {text.download}
          </Button>
          <p className="text-[13px] text-muted-foreground">{text.downloadHint}</p>
        </div>
      )}
      {unread.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">{text.unreadTitle}</h3>
          <p className="text-[13px] text-muted-foreground">{text.unreadHint}</p>
          {/* Every one of them, so the list scrolls by itself. */}
          <ul tabIndex={0} aria-label={text.unreadTitle} className="max-h-64 divide-y overflow-y-auto rounded-xl border text-sm">
            {unread.map(({ row, label, value }) => (
              <li key={`${row}-${label}`} className="flex flex-wrap gap-x-3 px-3 py-2">
                <span className="text-muted-foreground">
                  {text.row} {row}
                </span>
                <span>{label}</span>
                <bdi className="font-medium [overflow-wrap:anywhere]">{value}</bdi>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ROW_RESULTS.filter((result) => counts[result] > 0).map((result) => (
        <section key={result} className="space-y-2">
          <h3 className="text-sm font-semibold">
            {RESULT_LABELS[result]} <span className="font-normal text-muted-foreground">({text.firstRows(FIRST, counts[result])})</span>
          </h3>
          <ul className="divide-y rounded-xl border text-sm">
            {first(result).map(({ row, cells, ...found }) => (
              <li key={row} className="space-y-0.5 px-3 py-2">
                <p className="flex flex-wrap gap-x-3">
                  <span className="text-muted-foreground">
                    {text.row} {row}
                  </span>
                  <bdi className="font-medium [overflow-wrap:anywhere]">{cells.businessName || cells.contactName || LEADS_COPY.lead.noName}</bdi>
                  {[cells.phone, cells.email].filter(Boolean).map((contact, at) => (
                    <bdi key={at} className="[overflow-wrap:anywhere] text-muted-foreground">
                      {contact}
                    </bdi>
                  ))}
                </p>
                {result !== "new" && <p className="text-[13px] text-muted-foreground">{reasonOf({ result, sameAs: found.sameAs, wrong: found.wrong })}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
