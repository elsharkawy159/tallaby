"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CopyButton, Panel, PanelBody, PanelHeader, date } from "@/components/admin-ui";
import type { PersonPage } from "../_lib/sales-pages.server";
import { COPY, LOCALE_LABELS, ROLE_LABELS, TYPE_LABELS } from "../_lib/sales.copy";
import { EditPersonForm } from "./person-form.client";
import { PersonHistory } from "./person-history.client";
import { PersonSteps } from "./person-steps.client";
import { useHeldPage } from "./use-held-page.client";

const text = COPY.person;

/** One person: the steps, the form and the plans. The form starts again from what is saved after every change. */
export function PersonRecord({ page, today, added }: { page: PersonPage; today: string; added: boolean }) {
  const router = useRouter();
  const [saved, setSaved] = useState<string[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const message = useRef<HTMLDivElement>(null);
  const lines = saved ?? (added ? [text.addedNote(page.person.email)] : null);
  // The form keeps its page while somebody types; everything else always shows the newest.
  const held = useHeldPage(page, `${page.revision}:${page.pay?.revision ?? ""}`, dirty);
  const editable = held.page.person.status !== "ended" && !held.page.isOwn;
  // The form is gone, so nothing waits to be saved: another admin ended their work, and this one reloaded.
  if (dirty && !editable) setDirty(false);
  // The form starts again after a save, so the focus goes to what it did.
  useEffect(() => {
    if (saved) message.current?.focus();
  }, [saved]);
  const onDirty = useCallback((next: boolean) => {
    setDirty(next);
    if (next) setSaved(null);
  }, []);

  return (
    <>
      {lines && (
        <div ref={message} tabIndex={-1} role="status" className="space-y-1 rounded-[14px] bg-success-soft px-4 py-3 text-sm outline-none">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
      {page.isOwn ? (
        <p className="rounded-[14px] bg-accent-soft px-4 py-3 text-sm font-medium text-accent-ink">{text.own}</p>
      ) : (
        <Panel>
          <PanelHeader title={COPY.actions.title} description={page.loginDeleted && page.person.status !== "ended" ? COPY.actions.invite.note : undefined} />
          <PanelBody>
            <PersonSteps page={page} today={today} waiting={dirty} />
          </PanelBody>
        </Panel>
      )}
      <Facts page={page} full={!editable} />
      {editable && (
        <EditPersonForm
          key={held.revision}
          page={held.page}
          newer={held.newer}
          onSaved={(lines) => {
            held.accept();
            setSaved(lines);
          }}
          onDirty={onDirty}
          onReload={() => {
            held.accept();
            router.refresh();
          }}
        />
      )}
      <PersonHistory page={page} onSaved={setSaved} waiting={dirty} />
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

/** The code, and everything else too when there is no form to show it. */
function Facts({ page, full }: { page: PersonPage; full: boolean }) {
  const { person } = page;
  return (
    <Panel>
      <PanelHeader title={text.facts} />
      <PanelBody>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label={text.code}>
            <span className="flex items-center gap-2">
              <span className="font-mono">{person.referralCode}</span>
              <CopyButton value={person.referralCode} />
            </span>
            {person.status !== "ended" && <span className="text-[13px] text-muted-foreground">{text.linkNote}</span>}
          </Fact>
          {full && (
            <>
              <Fact label={COPY.people.columns.role}>{ROLE_LABELS[person.role]}</Fact>
              <Fact label={COPY.people.columns.manager}>
                <bdi>{page.managerName ?? COPY.people.noManager}</bdi>
              </Fact>
              <Fact label={COPY.people.columns.work}>
                {TYPE_LABELS[person.employmentType]}, {COPY.people.hours(person.hoursPerDay)}
              </Fact>
              <Fact label={COPY.people.columns.joined}>{date(person.joinedOn)}</Fact>
              {person.endedOn && (
                <Fact label={COPY.actions.end.field}>{person.endedOn < person.joinedOn ? COPY.actions.correct.never : date(person.endedOn)}</Fact>
              )}
              <Fact label={text.phoneFact}>{person.phone ? <bdi>{person.phone}</bdi> : COPY.notSet}</Fact>
              <Fact label={text.numberFact}>{person.employeeNumber ?? COPY.notSet}</Fact>
              <Fact label={text.localeFact}>{LOCALE_LABELS[person.locale]}</Fact>
            </>
          )}
        </dl>
      </PanelBody>
    </Panel>
  );
}
