"use client";

import { createContext, useContext, useId, useRef, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { HAND_STATUSES, SHARE_MAX, type LeadStatus } from "@workspace/lib/sales/leads";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Dialog, DialogContent } from "@workspace/ui/components/dialog";
import { changeLeads, giveLeads } from "@/actions/leads";
import { WindowTitle } from "@/components/invite/invite-parts.client";
import { Button, Field, invalidProps, Note, SelectInput, TextInput } from "@/components/ui";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { nameOf } from "./lead-parts";
import { changeSummary, nameList, type LeadItem, type LeadReceiver } from "./leads.lib";
import { useRefusal } from "./use-lead-error.client";

type Pickable = Pick<LeadItem, "id" | "businessName" | "contactName" | "forgotten">;
const Picked = createContext<{ ids: ReadonlySet<string>; pick: (id: string, on: boolean) => void } | null>(null);

const BOX = "size-5 rounded-[5px] border-(--s-field-strong)";

/** The first cell of a lead's row, with a box to choose it where many can be changed at once. */
export function PickLead({ lead, children }: { lead: Pickable; children: React.ReactNode }) {
  const t = useTranslations("team.leads");
  const picked = useContext(Picked);
  if (!picked) return children;
  return (
    <div className="flex items-start gap-1.5">
      {/* 32 px to press, as the name beside it. */}
      <label className="-ms-1.5 grid size-8 shrink-0 cursor-pointer place-items-center has-disabled:invisible">
        <Checkbox aria-label={t("select.one", { name: nameOf(lead) ?? t("noName") })} disabled={lead.forgotten} checked={picked.ids.has(lead.id)} onCheckedChange={(on) => picked.pick(lead.id, on === true)} className={BOX} />
      </label>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

type Result = { tone: "success" | "amber"; lines: string[] };

/**
 * A page of leads of which many can be chosen and changed at once. `people`: who a manager can
 * give them to. `only`: the page is for giving them out. `children` is the list.
 */
export function ManyLeads({ rows, people, only = false, today, children }: { rows: Pickable[]; people?: LeadReceiver[] | null; only?: boolean; today: string; children: React.ReactNode }) {
  const t = useTranslations("team.leads");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<"change" | "assign" | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const said = useRef<HTMLDivElement>(null);
  const pickable = rows.filter(({ forgotten }) => !forgotten);
  // The list may have come again without some of them.
  const ids = pickable.map(({ id }) => id).filter((id) => chosen.has(id));
  const done = (next: Result) => {
    setResult(next);
    setChosen(new Set());
    setOpen(null);
  };
  const names = new Map(rows.map((row) => [row.id, nameOf(row) ?? t("noName")]));
  const shared = { ids, done, onClose: () => setOpen(null) };

  return (
    <Picked.Provider
      value={{
        ids: chosen,
        pick: (id, on) => {
          setResult(null);
          setChosen((now) => new Set(on ? [...now, id] : [...now].filter((one) => one !== id)));
        },
      }}
    >
      <div ref={said} tabIndex={-1} role="status" className="outline-none">
        {result && (
          <Note tone={result.tone} icon={result.tone === "success" ? CheckCircle2 : AlertCircle} className="mx-(--s-pad-card) mb-3 max-[600px]:mx-3">
            {result.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </Note>
        )}
      </div>
      {pickable.length > 0 && (
        <label className="flex min-h-10 w-fit cursor-pointer items-center gap-2 px-(--s-pad-card) text-[13px] font-semibold text-(--s-text) max-[600px]:px-4">
          <Checkbox
            checked={ids.length === pickable.length}
            onCheckedChange={(on) => {
              setResult(null);
              setChosen(new Set(on === true ? pickable.map(({ id }) => id) : []));
            }}
            className={BOX}
          />
          {t("select.all")}
        </label>
      )}
      {children}
      {ids.length > 0 && (
        <div className="sticky bottom-3 z-10 mx-3 my-3 flex flex-wrap items-center gap-2 rounded-(--s-r-field) border border-(--s-line) bg-(--s-surface) px-4 py-2.5 shadow-(--s-shadow-menu) max-[1020px]:bottom-[calc(80px+env(safe-area-inset-bottom))] max-[600px]:px-3">
          <b role="status" className="me-auto text-[13px] text-(--s-ink)">
            {t("select.count", { count: ids.length })}
          </b>
          {!only && (
            <Button size="sm" variant="solid" onClick={() => setOpen("change")}>
              {t("many.open")}
            </Button>
          )}
          {people && (
            <Button size="sm" variant={only ? "amber" : "outline"} onClick={() => setOpen("assign")}>
              {t("assign.windowOpen")}
            </Button>
          )}
          <Button size="sm" variant="mini" onClick={() => setChosen(new Set())}>
            {t("select.clear")}
          </Button>
        </div>
      )}
      <ManyWindow open={open === "change"} title={t("many.title")} body={t("many.body")} onClose={() => setOpen(null)} back={said}>
        <ChangeForm {...shared} names={names} today={today} />
      </ManyWindow>
      {people && (
        <ManyWindow open={open === "assign"} title={t("assign.windowTitle")} body={t(people.some(({ startsOn }) => startsOn) ? "assign.windowBodyLater" : "assign.windowBody")} onClose={() => setOpen(null)} back={said}>
          <AssignForm {...shared} people={people} toTeam={!only} />
        </ManyWindow>
      )}
    </Picked.Provider>
  );
}

/** When it closes because something was done, the button that opened it is gone: the focus goes to the result. */
function ManyWindow({ open, title, body, onClose, back, children }: { open: boolean; title: string; body: string; onClose: () => void; back: React.RefObject<HTMLElement | null>; children: React.ReactNode }) {
  const tCommon = useTranslations("common");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={tCommon("close")}
        className="gap-4 max-[600px]:p-4 sm:max-w-[480px]"
        onCloseAutoFocus={(event) => {
          if (!back.current?.textContent) return;
          event.preventDefault();
          back.current.focus();
        }}
      >
        <WindowTitle title={title} body={body} />
        {children}
      </DialogContent>
    </Dialog>
  );
}

type Shared = { ids: string[]; done: (result: Result) => void };
const COLUMN = "flex flex-col gap-4";
const WHOLE = "self-start max-[600px]:w-full";

function ChangeForm({ ids, done, names, today }: Shared & { names: Map<string, string>; today: string }) {
  const t = useTranslations("team.leads.many");
  const tStatuses = useTranslations("team.leads.statuses");
  const refusal = useRefusal();
  const locale = useLocale();
  const id = useId();
  const [day, setDay] = useState<"" | "set" | "none">("");
  const [wrong, setWrong] = useState<"day" | "nothing" | null>(null);
  const { pending, result, run } = useServerAction(changeLeads, { error: "generic" } as Awaited<ReturnType<typeof changeLeads>>, (answer, { leadIds }) => {
    if (answer.error !== null) return;
    const { same, groups } = changeSummary(leadIds, answer, names);
    done({
      tone: groups.length ? "amber" : "success",
      lines: [
        ...(answer.changed || !same || groups.length ? [t("changed", { count: answer.changed })] : []),
        ...(same ? [t("already", { count: same })] : []),
        ...groups.map(({ code, count, names: some, others }) => `${t("refused", { count })} ${others ? t("names", { names: nameList(some, locale) }) : nameList(some, locale)}. ${refusal(code)}`),
      ],
    });
  });
  return (
    <form
      method="post"
      noValidate
      className={COLUMN}
      onInput={() => setWrong(null)}
      onSubmit={onSubmitFields((field) => {
        if (pending) return;
        const [status, date] = [field("status") as LeadStatus | "", field("date")];
        if (!status && !day) return setWrong("nothing");
        if (day === "set" && !(date >= today)) return setWrong("day");
        run({ leadIds: ids, ...(status && { status }), ...(day && { nextFollowUp: day === "set" ? date : null }) });
      })}
    >
      <Field label={t("status")} htmlFor={`${id}-status`}>
        <SelectInput id={`${id}-status`} name="status" defaultValue="">
          <option value="">{t("same")}</option>
          {HAND_STATUSES.map((status) => (
            <option key={status} value={status}>
              {tStatuses(status)}
            </option>
          ))}
        </SelectInput>
      </Field>
      <Field label={t("day")} htmlFor={`${id}-day`}>
        <SelectInput id={`${id}-day`} value={day} onChange={(event) => setDay(event.target.value as typeof day)}>
          <option value="">{t("same")}</option>
          <option value="set">{t("setDay")}</option>
          <option value="none">{t("noDay")}</option>
        </SelectInput>
      </Field>
      {day === "set" && (
        <Field label={t("date")} htmlFor={`${id}-date`} error={wrong === "day" && t("wrongDay")}>
          <TextInput id={`${id}-date`} name="date" type="date" min={today} className="text-start" {...invalidProps(`${id}-date`, wrong === "day")} />
        </Field>
      )}
      {wrong === "nothing" && <Refused>{t("nothing")}</Refused>}
      {!pending && !wrong && result?.error && <Refused>{refusal(result.error)}</Refused>}
      <Button type="submit" aria-disabled={pending || undefined} aria-busy={pending} className={WHOLE}>
        {t(pending ? "saving" : "save")}
      </Button>
    </form>
  );
}

const Refused = ({ children }: { children: React.ReactNode }) => (
  <Note role="alert" tone="danger" icon={AlertCircle}>
    {children}
  </Note>
);

function AssignForm({ ids, done, people, toTeam }: Shared & { people: LeadReceiver[]; toTeam: boolean }) {
  const t = useTranslations("team.leads.assign");
  const locale = useLocale();
  const refusal = useRefusal();
  const id = useId();
  const [evenly, setEvenly] = useState(false);
  const [to, setTo] = useState("");
  const [sharers, setSharers] = useState<string[]>(people.filter(({ you, startsOn }) => !you && !startsOn).map((person) => person.id));
  const [wrong, setWrong] = useState(false);
  const { pending, result, run } = useServerAction(giveLeads, { error: "generic" } as Awaited<ReturnType<typeof giveLeads>>, (answer) => {
    if (answer.error !== null) return;
    const { moved, skipped } = answer;
    done({ tone: skipped ? "amber" : "success", lines: [t("moved", { count: moved }), ...(skipped ? [t("skipped", { count: skipped })] : [])] });
  });
  const called = ({ name, you }: LeadReceiver) => (you ? t("you", { name }) : name);
  const number = (value: number) => formatNumber(value, locale);
  const starts = ({ startsOn }: LeadReceiver) => startsOn && t("starts", { date: formatDate(`${startsOn}T12:00:00Z`, locale) });
  const load = (person: LeadReceiver) => [starts(person), t("load", { open: number(person.open), overdue: number(person.overdue) })].filter(Boolean).join(" · ");
  const receiver = people.find((person) => person.id === to);
  // Somebody may have left since the window opened.
  const ready = sharers.filter((one) => people.some((person) => person.id === one));
  return (
    <form
      method="post"
      noValidate
      className={COLUMN}
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        if (evenly ? !ready.length || ready.length > SHARE_MAX : !to) return setWrong(true);
        run({ leadIds: ids, to: evenly ? { evenly: ready } : to === "team" ? "team" : { memberId: to } });
      }}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("how")}</legend>
        {([false, true] as const).map((many) => (
          <label key={String(many)} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px] text-(--s-text)">
            <input
              type="radio"
              name="how"
              checked={evenly === many}
              onChange={() => {
                setEvenly(many);
                setWrong(false);
              }}
              className="size-4 accent-(--s-primary)"
            />
            {t(many ? "evenly" : "one")}
          </label>
        ))}
      </fieldset>
      {evenly ? (
        <fieldset className="flex flex-col" {...(wrong && { "aria-describedby": `${id}-wrong` })}>
          <legend className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("who")}</legend>
          <p className="mb-1 text-xs text-(--s-subtle)">{t("evenlyNote")}</p>
          <div className="max-h-[240px] overflow-y-auto">
            {people.map((person) => (
              <label key={person.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 px-1 text-[13px] text-(--s-text)">
                <Checkbox
                  checked={sharers.includes(person.id)}
                  onCheckedChange={(on) => {
                    setWrong(false);
                    setSharers((now) => (on === true ? [...now, person.id] : now.filter((one) => one !== person.id)));
                  }}
                  className={BOX}
                />
                <span className="min-w-0 flex-1">
                  <bdi className="block w-fit max-w-full [overflow-wrap:anywhere]">{called(person)}</bdi>
                  <span className="block text-xs text-(--s-subtle)">{load(person)}</span>
                </span>
              </label>
            ))}
          </div>
          {wrong && (
            <p id={`${id}-wrong`} role="alert" className="mt-1 text-xs font-semibold text-destructive">
              {t("needPeople", { max: SHARE_MAX })}
            </p>
          )}
        </fieldset>
      ) : (
        <Field label={t("to")} htmlFor={`${id}-to`} note={receiver && load(receiver)} error={wrong && t("needPerson")}>
          <SelectInput id={`${id}-to`} value={to} onChange={(event) => {
              setTo(event.target.value);
              setWrong(false);
            }} {...invalidProps(`${id}-to`, wrong)}>
            <option value="">{t("pick")}</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {[called(person), starts(person)].filter(Boolean).join(" · ")}
              </option>
            ))}
            {toTeam && <option value="team">{t("team")}</option>}
          </SelectInput>
        </Field>
      )}
      {!pending && !wrong && result?.error && <Refused>{refusal(result.error)}</Refused>}
      <Button type="submit" aria-disabled={pending || undefined} aria-busy={pending} className={WHOLE}>
        {t(pending ? "saving" : "save")}
      </Button>
    </form>
  );
}
