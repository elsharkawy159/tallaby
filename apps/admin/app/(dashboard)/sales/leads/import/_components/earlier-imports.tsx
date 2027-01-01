import type { LeadImport } from "@workspace/lib/sales/leads";
import { Panel, PanelBody, PanelHeader, Pill, dateTime } from "@/components/admin-ui";
import { LEADS_COPY } from "../../../_lib/leads.copy";

const text = LEADS_COPY.import.earlier;

/** The latest imports. One that stopped half-way says what is in, and how to go on. */
export function EarlierImports({ imports }: { imports: LeadImport[] }) {
  if (imports.length === 0) return null;
  return (
    <Panel>
      <PanelHeader title={text.title} description={imports.some((file) => !file.finishedAt) ? text.unfinishedHint : undefined} />
      <PanelBody>
        <ul className="divide-y">
          {imports.map(({ id, fileName, rows, counts, by, startedAt, finishedAt }) => (
            <li key={id} className="space-y-1 py-3 text-sm first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <bdi className="min-w-0 font-medium [overflow-wrap:anywhere]">{fileName}</bdi>
                <Pill tone={finishedAt ? "success" : "warning"}>{finishedAt ? text.finished : text.unfinished}</Pill>
              </div>
              <p>{text.counts(counts.new, counts.new + counts.duplicate_in_file + counts.is_lead + counts.is_merchant + counts.wrong, rows)}</p>
              <p className="text-xs text-muted-foreground">
                <bdi>{text.line(by ?? text.someone, dateTime(startedAt))}</bdi>
              </p>
            </li>
          ))}
        </ul>
      </PanelBody>
    </Panel>
  );
}
