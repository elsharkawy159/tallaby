"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@workspace/ui/components/button";
import { Field, FieldDescription, FieldLabel } from "@workspace/ui/components/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { batchesOf, countResults, findHeader, guessColumns, IMPORT_MAX_ROWS, LEAD_FIELDS, PHONE_COUNTRIES, type ColumnMapping, type ImportCounts, type LeadField, type PhoneCountry, type RowResult } from "@workspace/lib/sales/leads";
import { Panel, PanelBody, PanelHeader } from "@/components/admin-ui";
import { useUnsavedWarning } from "../../../_components/use-form.client";
import { COUNTRY_LABELS, FILE_PROBLEMS, LEAD_ERRORS, LEAD_FIELD_LABELS, LEADS_COPY, type LeadAnswerCode } from "../../../_lib/leads.copy";
import { namesOf, NOBODY, receiverOf, ReceiverChoice, type Receiving } from "../../_components/receivers.client";
import { isMapped, isTwice, joinChecks, leadRows, refusedRows, rowsToSend, sendBatches } from "../../_lib/import-plan.lib";
import type { Receivers } from "../../_lib/leads-pages.server";
import { readFile } from "../../_lib/read-file.client";
import type { Sheet } from "../../_lib/read-sheet.lib";
import { saveSheet } from "../../_lib/save-file.client";
import { checkImportAction, finishImportAction, importBatchAction, startImportAction } from "../../leads.server";
import { CheckResults, Counts } from "./check-results.client";

const text = LEADS_COPY.import;
const NO_COLUMN = "none";

type Chosen = { name: string; sheets: Sheet[]; sheet: number; header: number | null; mapping: ColumnMapping; country: PhoneCountry };
/** The rows of one check, so what is imported is what was checked. */
type Checked = { results: RowResult[]; counts: ImportCounts };
/** `results`: what was answered for each batch; the next one to send is the first without. */
type Running = { importId: string | null; results: RowResult[][]; counts: ImportCounts | null };
const NOT_STARTED: Running = { importId: null, results: [], counts: null };
type Problem = { text: string; isReceiver?: boolean };

/** File, columns, check, import, done. The rows stay in this page; each batch is saved by itself. */
export function ImportWizard({ receivers }: { receivers: Receivers }) {
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [progress, setProgress] = useState(0);
  const [receiving, setReceiving] = useState<Receiving>(NOBODY);
  const [running, setRunning] = useState<Running>(NOT_STARTED);
  const [isBusy, setIsBusy] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  /** One piece of work at a time; an older one, or one whose page is gone, stops between batches. */
  const work = useRef(0);
  const stopAsked = useRef(false);
  const begin = () => (work.current += 1);
  // Next keeps a page that was left, as it was, for the way back: there it can go on.
  useEffect(
    () => () => {
      work.current += 1;
      setIsBusy(false);
      setIsStopping(false);
    },
    [],
  );
  useUnsavedWarning(isBusy && step === 3);

  const go = (next: number) => {
    begin();
    setIsBusy(false);
    setIsStopping(false);
    setProblem(null);
    setStep(next);
    requestAnimationFrame(() => title.current?.focus());
  };
  const startAgain = () => {
    setChosen(null);
    setChecked(null);
    go(0);
  };

  const open = async (file: File) => {
    const mine = begin();
    setIsBusy(true);
    setProblem(null);
    const read = await readFile(file).catch(() => ({ ok: false as const, error: "unreadable" as const }));
    if (work.current !== mine) return;
    setIsBusy(false);
    if (!read.ok) return setProblem({ text: FILE_PROBLEMS[read.error] });
    setChosen({ name: file.name, sheets: read.sheets, country: "20", ...sheetChoice(read.sheets, 0) });
    go(1);
  };

  const sheet = chosen?.sheets[chosen.sheet];
  const fileRows = chosen && sheet ? leadRows(sheet.rows, chosen.header) : [];
  const isHidden = new Set(sheet?.hidden);
  const hiddenRows = fileRows.filter(({ row }) => isHidden.has(row)).length;

  const check = async () => {
    if (!chosen) return;
    go(2);
    const mine = begin();
    setChecked(null);
    setProgress(0);
    setIsBusy(true);
    const rows = rowsToSend(fileRows, chosen.mapping);
    const found: RowResult[] = [];
    const end = await sendBatches({
      batches: batchesOf(rows),
      from: 0,
      send: (_, batch) => checkImportAction({ rows: batch, country: chosen.country }),
      onAnswer: (_, { results }) => {
        found.push(...results);
        if (work.current === mine) setProgress(found.length);
      },
      isStopped: () => work.current !== mine,
    });
    if (work.current !== mine) return;
    setIsBusy(false);
    if (end.refusal) return setProblem({ text: messageOf(end.refusal.error, text.check.failed) });
    const results = joinChecks(rows, found, chosen.country);
    setChecked({ results, counts: countResults(results) });
  };

  const toImport = () => {
    setRunning(NOT_STARTED);
    go(3);
  };

  const run = async () => {
    if (!chosen || isBusy) return;
    const choice = receiverOf(receiving);
    if ("missing" in choice) return setProblem({ text: choice.missing, isReceiver: true });
    const mine = begin();
    setIsBusy(true);
    setProblem(null);
    const stopWith = (next: Problem | null) => {
      if (work.current !== mine) return;
      setIsBusy(false);
      setIsStopping(false);
      setProblem(next);
    };
    const rows = rowsToSend(fileRows, chosen.mapping);
    let { importId } = running;
    if (!importId) {
      const started = await startImportAction({ fileName: chosen.name, rows: rows.length, mapping: chosen.mapping }).catch(() => ({ ok: false as const, error: "failed" as const }));
      if (!started.ok) return stopWith({ text: LEAD_ERRORS[started.error] });
      importId = started.importId;
      if (work.current !== mine) return;
      setRunning((now) => ({ ...now, importId }));
    }
    const id = importId;
    const end = await sendBatches({
      batches: batchesOf(rows),
      from: running.results.length,
      send: (batch, part) => importBatchAction({ importId: id, batch, rows: part, country: chosen.country, assignTo: choice.to }),
      onAnswer: (batch, { results, counts }) => setRunning((now) => ({ importId: id, results: Object.assign([...now.results], { [batch]: results }), counts })),
      isStopped: () => work.current !== mine || stopAsked.current,
    });
    if (end.stopped) return stopWith({ text: text.run.stopped });
    if (end.refusal) {
      const { error } = end.refusal;
      const names = "assigneeIds" in end.refusal ? end.refusal.assigneeIds : undefined;
      return stopWith({ text: names?.length ? LEADS_COPY.assign.notActive(namesOf(names, receivers)) : messageOf(error, text.run.failed), isReceiver: error === "assignee_invalid" || error === "own_account" });
    }
    const finished = await finishImportAction(id).catch(() => ({ ok: false as const, error: "failed" as const }));
    if (!finished.ok) return stopWith({ text: messageOf(finished.error, text.run.failed) });
    if (work.current !== mine) return;
    setRunning((now) => ({ ...now, counts: finished.counts }));
    go(4);
  };

  const download = (results: RowResult[]) => {
    if (!chosen || !sheet) return;
    const header = chosen.header === null ? [] : sheet.rows[chosen.header]!.cells;
    const width = Math.max(header.length, ...fileRows.map(({ cells }) => cells.length));
    const names = Array.from({ length: width }, (_, at) => header[at] || text.columns.column(at + 1));
    const file = refusedRows(names, fileRows, results);
    void saveSheet(`refused-${chosen.name.replace(/\.[^.]*$/, "")}.xlsx`, file.header, file.rows).catch(() => setProblem({ text: LEAD_ERRORS.failed }));
  };

  const alert = problem && (
    <p role="alert" className="text-sm text-destructive-foreground">
      {problem.text}
    </p>
  );
  const hasStarted = running.importId !== null;
  const answered = running.results.flat();

  return (
    <Panel>
      <div className="px-4 pt-4 sm:px-5">
        <ol className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden>
          {text.steps.map((name, at) => (
            <li key={name} className={at === step ? "font-semibold text-foreground" : undefined}>
              {at + 1}. {name}
            </li>
          ))}
        </ol>
        <h2 ref={title} tabIndex={-1} className="sr-only">
          {text.stepOf(step + 1, text.steps[step]!)}
        </h2>
      </div>

      {step === 0 && <ChooseFile isBusy={isBusy} alert={alert} onFile={open} />}

      {step === 1 && chosen && sheet && (
        <Columns
          chosen={chosen}
          onChange={(patch) => setChosen({ ...chosen, ...patch })}
          count={fileRows.length}
          hidden={hiddenRows}
          isTooMany={sheet.tooMany || fileRows.length > IMPORT_MAX_ROWS}
          example={(at) => fileRows.find(({ cells }) => cells[at]?.trim())?.cells[at]}
          onBack={startAgain}
          onNext={check}
        />
      )}

      {step === 2 && (
        <>
          <PanelHeader title={text.check.title} description={text.check.hint} />
          <PanelBody className="gap-4">
            {isBusy && <Bar label={text.check.running(progress, fileRows.length)} done={progress} total={fileRows.length} />}
            {alert}
            {checked && <CheckResults results={checked.results} counts={checked.counts} rows={fileRows} mapping={chosen!.mapping} onDownload={() => download(checked.results)} />}
            <div className="flex flex-wrap gap-2">
              {checked && checked.counts.new > 0 && (
                <Button type="button" onClick={toImport}>
                  {text.check.next}
                </Button>
              )}
              {!checked && !isBusy && (
                <Button type="button" onClick={check}>
                  {text.check.again}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={() => go(1)}>
                {text.backStep}
              </Button>
              {checked?.counts.new === 0 && (
                <Button type="button" variant="outline" onClick={startAgain}>
                  {text.another}
                </Button>
              )}
            </div>
          </PanelBody>
        </>
      )}

      {step === 3 && checked && (
        <>
          <PanelHeader title={text.run.title} description={text.run.hint} />
          <PanelBody className="gap-4">
            <ReceiverChoice value={receiving} onChange={(next) => (setReceiving(next), setProblem(null))} receivers={receivers} shared disabled={isBusy} />
            <p className="rounded-xl border bg-muted/40 px-4 py-3 text-sm">{text.run.safe}</p>
            {hasStarted && <Bar label={`${text.run.running(answered.length, fileRows.length)}. ${text.run.saved(running.counts?.new ?? 0)}`} done={answered.length} total={fileRows.length} />}
            {alert}
            <div className="flex flex-wrap items-center gap-2">
              {isBusy ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isStopping}
                    onClick={() => {
                      stopAsked.current = true;
                      setIsStopping(true);
                    }}
                  >
                    {isStopping ? text.run.stopping : text.run.stop}
                  </Button>
                  <span className="text-[13px] text-muted-foreground">{text.run.keepOpen}</span>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    onClick={() => {
                      stopAsked.current = false;
                      void run();
                    }}
                  >
                    {hasStarted ? text.run.resume : text.run.start(checked.counts.new)}
                  </Button>
                  {hasStarted ? (
                    <Button type="button" variant="outline" onClick={startAgain}>
                      {text.another}
                    </Button>
                  ) : (
                    <Button type="button" variant="outline" onClick={() => go(2)}>
                      {text.backStep}
                    </Button>
                  )}
                </>
              )}
            </div>
          </PanelBody>
        </>
      )}

      {step === 4 && running.counts && (
        <>
          <PanelHeader title={text.done.title(running.counts.new)} />
          <PanelBody className="gap-4">
            <Counts counts={running.counts} />
            {alert}
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/sales/leads">{text.done.toLeads}</Link>
              </Button>
              {answered.some(({ result }) => result !== "new") && (
                <Button type="button" variant="outline" onClick={() => download(answered)}>
                  {text.check.download}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={startAgain}>
                {text.done.again}
              </Button>
            </div>
          </PanelBody>
        </>
      )}
    </Panel>
  );
}

/** What didn't answer says what that means here; a refusal says why. */
const messageOf = (error: LeadAnswerCode, failed: string) => (error === "failed" ? failed : error === "busy" ? `${failed} ${LEAD_ERRORS.busy}` : LEAD_ERRORS[error]);

/** A sheet, with the names of its columns and what they mean guessed. */
function sheetChoice(sheets: Sheet[], sheet: number): Pick<Chosen, "sheet" | "header" | "mapping"> {
  const { rows } = sheets[sheet]!;
  const header = findHeader(rows);
  return { sheet, header, mapping: header === null ? {} : guessColumns(rows[header]!.cells) };
}

function Bar({ label, done, total }: { label: string; done: number; total: number }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="space-y-2">
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} className="h-2 overflow-hidden rounded-full bg-primary/20">
        <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-sm">{label}</p>
    </div>
  );
}

function ChooseFile({ isBusy, alert, onFile }: { isBusy: boolean; alert: ReactNode; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const take = (file: File | undefined) => {
    if (file && !isBusy) onFile(file);
  };
  return (
    <>
      <PanelHeader title={text.file.title} description={text.file.hint} />
      <PanelBody className="gap-4">
        <div
          className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            take(event.dataTransfer.files[0]);
          }}
        >
          <input
            ref={input}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="sr-only"
            tabIndex={-1}
            aria-label={text.file.title}
            onChange={(event) => {
              const file = event.target.files?.[0];
              // The same file can be chosen again after a correction.
              event.target.value = "";
              take(file);
            }}
          />
          <Button type="button" onClick={() => input.current?.click()} disabled={isBusy} aria-busy={isBusy}>
            {isBusy ? text.file.reading : text.file.button}
          </Button>
          <p className="text-[13px] text-muted-foreground max-sm:hidden">{text.file.drop}</p>
        </div>
        {alert}
      </PanelBody>
    </>
  );
}

function Columns({
  chosen,
  onChange,
  count,
  hidden,
  isTooMany,
  example,
  onBack,
  onNext,
}: {
  chosen: Chosen;
  onChange: (patch: Partial<Chosen>) => void;
  count: number;
  /** How many of them Excel doesn't show. */
  hidden: number;
  isTooMany: boolean;
  example: (at: number) => string | undefined;
  onBack: () => void;
  onNext: () => void;
}) {
  const { rows, isCut } = chosen.sheets[chosen.sheet]!;
  const { mapping, header } = chosen;
  const width = Math.max(...rows.map(({ cells }) => cells.length));
  const names = Array.from({ length: width }, (_, at) => (header === null ? "" : rows[header]!.cells[at]?.trim()) || text.columns.column(at + 1));
  const problem = isTooMany ? FILE_PROBLEMS.too_many : count === 0 ? FILE_PROBLEMS.empty : !isMapped(mapping) ? text.columns.need : isTwice(mapping) ? text.columns.twice : null;
  const map = (field: LeadField, value: string) => {
    const { [field]: _, ...rest } = mapping;
    onChange({ mapping: value === NO_COLUMN ? rest : { ...rest, [field]: Number(value) } });
  };
  return (
    <>
      <PanelHeader title={text.columns.title} description={text.columns.hint} />
      <PanelBody className="gap-5">
        <p className="text-sm font-medium [overflow-wrap:anywhere]">
          <bdi>{chosen.name}</bdi>
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {chosen.sheets.length > 1 && (
            <Choice label={text.columns.sheet} value={String(chosen.sheet)} onChange={(value) => onChange(sheetChoice(chosen.sheets, Number(value)))} options={chosen.sheets.map(({ name }, at) => [String(at), name])} />
          )}
          <Choice
            label={text.columns.header}
            value={header === null ? NO_COLUMN : String(header)}
            onChange={(value) => {
              const next = value === NO_COLUMN ? null : Number(value);
              onChange({ header: next, mapping: next === null ? mapping : guessColumns(rows[next]!.cells) });
            }}
            options={[...rows.slice(0, 10).map(({ row, cells }, at): [string, string] => [String(at), text.columns.headerRow(row, cells.filter((cell) => cell.trim()).slice(0, 4).join(", "))]), [NO_COLUMN, text.columns.noHeader]]}
          />
          <Choice label={text.columns.country} hint={text.columns.countryHint} value={chosen.country} onChange={(value) => onChange({ country: value as PhoneCountry })} options={PHONE_COUNTRIES.map((code) => [code, COUNTRY_LABELS[code]])} />
        </div>
        <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
          {LEAD_FIELDS.map((field) => {
            const at = mapping[field];
            const shown = at === undefined ? undefined : example(at);
            return (
              <Choice
                key={field}
                label={LEAD_FIELD_LABELS[field]}
                hint={shown && text.columns.example(shown.length > 60 ? `${shown.slice(0, 60)}…` : shown)}
                value={at === undefined ? NO_COLUMN : String(at)}
                onChange={(value) => map(field, value)}
                options={[[NO_COLUMN, text.columns.skip], ...names.map((name, column): [string, string] => [String(column), name])]}
              />
            );
          })}
        </div>
        {hidden > 0 && <p className="text-sm">{text.columns.hidden(hidden)}</p>}
        {isCut && !isTooMany && <p className="text-sm">{text.columns.cut}</p>}
        {problem && (
          <p role="status" className="text-sm text-destructive-foreground">
            {problem}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={onNext} disabled={problem !== null}>
            {text.columns.next(count)}
          </Button>
          <Button type="button" variant="outline" onClick={onBack}>
            {text.another}
          </Button>
        </div>
      </PanelBody>
    </>
  );
}

function Choice({ label, hint, value, onChange, options }: { label: string; hint?: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return (
    <Field className="min-w-0 gap-1.5">
      <FieldLabel>{label}</FieldLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full min-w-0" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-w-[calc(100vw-2rem)]">
          {options.map(([id, name]) => (
            <SelectItem key={id} value={id}>
              <bdi className="[overflow-wrap:anywhere]">{name}</bdi>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && (
        <FieldDescription className="text-[13px] [overflow-wrap:anywhere]">
          <bdi>{hint}</bdi>
        </FieldDescription>
      )}
    </Field>
  );
}
