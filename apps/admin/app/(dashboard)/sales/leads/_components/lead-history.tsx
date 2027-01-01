import type { LeadActivity, LeadHolder, LeadStatus } from "@workspace/lib/sales/leads";
import { LEAD_HISTORY_MAX } from "@workspace/lib/sales/leads";
import { Panel, PanelBody, PanelHeader, dateTime, statusMeta } from "@/components/admin-ui";
import { KIND_LABELS, LEAD_FIELD_LABELS, LEADS_COPY } from "../../_lib/leads.copy";

const text = LEADS_COPY.lead;
const isolated = (name: string) => `\u2068${name}\u2069`;
const holder = (to: LeadHolder | null) => (to ? isolated(to.team ? LEADS_COPY.list.team(to.name) : to.name) : LEADS_COPY.list.nobody);
const status = (value: LeadStatus | null) => statusMeta("lead", value).label;

function whatOf(activity: LeadActivity): string {
  switch (activity.kind) {
    case "status":
      return text.statusMoved(status(activity.from as LeadStatus), status(activity.to as LeadStatus));
    case "assignment":
      return text.assigned(holder(activity.from as LeadHolder | null), holder(activity.to as LeadHolder | null));
    case "edit":
      return text.edited((activity.fields ?? []).map((field) => LEAD_FIELD_LABELS[field] ?? field));
    case "system":
      return activity.to ? text.statusMoved(status(activity.from as LeadStatus), status(activity.to as LeadStatus)) : text.automatic;
    default:
      return KIND_LABELS[activity.kind];
  }
}

const whoOf = ({ by }: LeadActivity) => (by === null ? text.system : (by.name ?? (by.kind === "admin" ? text.anAdmin : text.employee)));

export function LeadHistory({ history }: { history: LeadActivity[] }) {
  return (
    <Panel>
      <PanelHeader title={text.history} description={history.length >= LEAD_HISTORY_MAX ? text.historyMore(LEAD_HISTORY_MAX) : undefined} />
      <PanelBody>
        {history.length === 0 && <p className="text-sm text-muted-foreground">{text.historyEmpty}</p>}
        <ol className="divide-y">
          {history.map((activity) => (
            <li key={activity.id} className="space-y-1 py-3 text-sm first:pt-0 last:pb-0">
              <p className="font-medium [overflow-wrap:anywhere]">{whatOf(activity)}</p>
              {activity.text && (
                <p dir="auto" className="text-start [overflow-wrap:anywhere] whitespace-pre-line">
                  {activity.text}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                <bdi>{whoOf(activity)}</bdi>, {dateTime(activity.createdAt)}
              </p>
            </li>
          ))}
        </ol>
      </PanelBody>
    </Panel>
  );
}
