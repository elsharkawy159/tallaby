"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { MAX_PEOPLE_AT_ONCE, nextMonth } from "@workspace/lib/sales";
import { Panel, PanelBody, PanelHeader } from "@/components/admin-ui";
import type { PickablePerson } from "../_lib/sales-pages.server";
import { egp, monthChoices, monthList, monthName, refusalOf } from "../_lib/sales-form.lib";
import { COPY, ERRORS, ROLE_LABELS } from "../_lib/sales.copy";
import { applyTemplateAction, previewTemplateAction, type AppliedPerson } from "../sales.server";
import { RulesText } from "./person-history.client";

const text = COPY.apply;
type Preview = { people: AppliedPerson[]; revision: string };

/** Gives a template to picked people: first what changes for each, then the change itself. */
export function ApplyTemplate({ templateId, people, running, unsaved }: { templateId: string; people: PickablePerson[]; running: string; unsaved: boolean }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(nextMonth(running));
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const wanted = search.trim().toLowerCase();
  const shown = people.filter((person) => person.name.toLowerCase().includes(wanted));
  const reachable = preview?.people.filter((person) => person.refused === null).length ?? 0;
  const tooMany = picked.length > MAX_PEOPLE_AT_ONCE;
  /** Another choice makes the list on screen wrong. */
  const change = (run: () => void) => {
    run();
    setPreview(null);
    setMessage(null);
  };

  const once = (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    startTransition(async () => {
      try {
        await work();
      } catch {
        setMessage({ text: ERRORS.failed, good: false });
      } finally {
        busy.current = false;
      }
    });
  };
  const input = { templateId, memberIds: picked, month };
  const load = async (note: string | null) => {
    const answer = await previewTemplateAction(input);
    if (!answer.ok) {
      setPreview(null);
      return setMessage({ text: refusalOf(answer).error, good: false });
    }
    setPreview({ people: answer.people, revision: answer.revision });
    setMessage(note ? { text: note, good: false } : null);
    requestAnimationFrame(() => heading.current?.focus());
  };
  const show = () => {
    if (picked.length === 0) return setMessage({ text: text.pickSome, good: false });
    once(() => load(null));
  };
  const apply = () =>
    once(async () => {
      if (!preview) return;
      const answer = await applyTemplateAction({ ...input, revision: preview.revision });
      // Show the new list at once: the admin decides again on what is true now.
      if (!answer.ok && answer.error === "changed") return load(text.changedMeanwhile);
      if (!answer.ok) return setMessage({ text: refusalOf(answer).error, good: false });
      const done = text.done(answer.people.filter((person) => person.refused === null).length);
      toast.success(done);
      setPreview(null);
      setPicked([]);
      setMessage({ text: done, good: true });
      router.refresh();
    });

  return (
    <Panel>
      <PanelHeader title={text.title} description={text.hint} />
      <PanelBody className="gap-5">
        {people.length === 0 ? (
          <p className="text-sm text-muted-foreground">{text.pickNone}</p>
        ) : unsaved ? (
          <p className="text-sm text-muted-foreground">{COPY.templates.unsavedApply}</p>
        ) : (
          <>
            <fieldset className="min-w-0 space-y-3" disabled={pending}>
              <legend className="mb-2 text-sm font-medium">
                {text.pick} <span className="font-normal text-muted-foreground">({text.picked(picked.length)})</span>
              </legend>
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text.search} aria-label={text.search} autoComplete="off" />
              <ul className="max-h-64 divide-y overflow-y-auto rounded-xl border">
                {shown.map((person) => (
                  <li key={person.id}>
                    <Label htmlFor={`pick-${person.id}`} className="flex items-center gap-3 px-3 py-2.5 font-normal">
                      <Checkbox
                        id={`pick-${person.id}`}
                        checked={picked.includes(person.id)}
                        onCheckedChange={(on) => change(() => setPicked((now) => (on === true ? [...now, person.id] : now.filter((id) => id !== person.id))))}
                      />
                      <span className="min-w-0 flex-1 truncate">
                        <bdi>{person.name}</bdi>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">{ROLE_LABELS[person.role]}</span>
                    </Label>
                  </li>
                ))}
                {shown.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">{COPY.people.noMatch}</li>}
              </ul>
            </fieldset>
            <div className="space-y-1.5">
              <Label htmlFor="apply-month">{text.month}</Label>
              <Select value={month} onValueChange={(value) => change(() => setMonth(value))} disabled={pending}>
                <SelectTrigger id="apply-month" className="w-full sm:w-72" aria-describedby="apply-month-hint">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {monthChoices(running, { withRunning: false }).map((choice) => (
                    <SelectItem key={choice.value} value={choice.value}>
                      {choice.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p id="apply-month-hint" className="text-[13px] text-muted-foreground">
                {text.monthHint}
              </p>
            </div>
            <div>
              <Button type="button" variant="outline" onClick={show} disabled={pending || tooMany} aria-busy={pending} aria-describedby={tooMany ? "apply-too-many" : undefined}>
                {text.preview}
              </Button>
              <p id="apply-too-many" role="status" className="mt-1.5 text-sm text-destructive-foreground empty:hidden">
                {tooMany && text.tooMany(MAX_PEOPLE_AT_ONCE)}
              </p>
            </div>
          </>
        )}
        <div role="status">{message && <p className={message.good ? "text-sm text-success" : "text-sm text-destructive-foreground"}>{message.text}</p>}</div>
        {preview && !unsaved && (
          <div className="space-y-4 border-t pt-4">
            <h3 ref={heading} tabIndex={-1} className="font-semibold outline-none">
              {text.previewTitle(monthName(month))}
            </h3>
            <ul className="divide-y">
              {preview.people.map((person) => (
                <PreviewPerson key={person.memberId} person={person} />
              ))}
            </ul>
            {reachable === 0 ? (
              <p className="text-sm text-muted-foreground">{text.nobody}</p>
            ) : (
              <Button type="button" variant="secondary" onClick={apply} disabled={pending} aria-busy={pending}>
                {text.confirm(reachable)}
              </Button>
            )}
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}

function PreviewPerson({ person }: { person: AppliedPerson }) {
  const { before, after } = person;
  const same = before !== null && after !== null && JSON.stringify(before) === JSON.stringify(after);
  const amount = (salary: number | null) => (salary === null ? COPY.notSet : egp(salary));
  return (
    <li className="space-y-2 py-3 text-sm first:pt-0">
      <p className="font-medium">
        <bdi>{person.name ?? COPY.person.someone}</bdi>
      </p>
      {person.refused !== null ? (
        <p className="text-destructive-foreground">
          {text.refused}: {ERRORS[person.refused]}
        </p>
      ) : (
        <>
          {same ? (
            <p className="text-muted-foreground">{text.noChange}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="text-muted-foreground">
                <p className="text-xs font-medium">{text.before}</p>
                {before ? <RulesText rules={before} /> : <p>{text.first}</p>}
              </div>
              {after && (
                <div>
                  <p className="text-xs font-medium">{text.after}</p>
                  <RulesText rules={after} />
                </div>
              )}
            </div>
          )}
          {"salaryAfter" in person && (
            <p>
              {person.salaryMonths.length === 0
                ? text.salarySame
                : `${COPY.calculator.salary}: ${amount(person.salaryBefore)} → ${amount(person.salaryAfter)}. ${text.salaryMonths(monthList(person.salaryMonths))}`}
            </p>
          )}
          {person.replaces && <p className="text-muted-foreground">{text.replaces}</p>}
          {person.laterMonths.length > 0 && <p className="font-medium text-accent-ink">{text.keeps(monthList(person.laterMonths))}</p>}
        </>
      )}
    </li>
  );
}
