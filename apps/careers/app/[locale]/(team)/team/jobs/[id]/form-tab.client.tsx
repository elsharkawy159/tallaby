"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ClipboardList, Copy, Eye, PencilLine, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { newQuestion, QUESTION_TYPES, questionsOf, say, STANDARD_FIELDS, standardLabel, standardQuestion, type FormDefinition, type FormProblem, type FormSection, type Question, type Words } from "@workspace/lib/careers";
import { copyForm } from "@/actions/jobs";
import { FormPreview } from "@/components/form/form-preview.client";
import { useTeamToast } from "@/components/team/team-error.client";
import { Button, Card, IconButton, Note, SectionCard, SelectInput, Toggle } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import { WordsField } from "@/components/ui/inputs.client";
import { SortableList } from "@/components/ui/sortable-list.client";
import { addQuestions, duplicateQuestion, moveSection, moveToSection, removeQuestion, removeSection, updateQuestion, updateSection } from "@/lib/team/editor.lib";
import { READY_KEYS, readyLabel, readyQuestion } from "@/lib/team/library.lib";
import { QuestionEditor } from "./question-editor.client";

const newId = () => crypto.randomUUID();
type Props = { form: FormDefinition; change: (form: FormDefinition) => void; editable: boolean; asked: Question[]; problems: { questionId: string; problem: FormProblem }[]; otherJobs: { id: string; title: Words }[] };

export function FormTab({ form, change, editable, asked, problems, otherJobs }: Props) {
  const t = useTranslations("team.form");
  const locale = useLocale();
  const answer = useTeamToast();
  const [open, setOpen] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [from, setFrom] = useState("");
  const [copying, setCopying] = useState(false);
  const questions = questionsOf(form);
  const add = (sectionId: string, question: Question) => {
    change(addQuestions(form, sectionId, [question]));
    setOpen(question.id);
  };
  const copy = async (close: () => void) => {
    setCopying(true);
    const result = await copyForm(from).catch(() => ({ ok: false, error: "generic" }) as const);
    setCopying(false);
    close();
    if (answer(result, t("copied")) && result.ok) change(result.form);
  };

  return (
    <>
      <SectionCard
        icon={ClipboardList}
        title={t("title")}
        description={t("body")}
        action={
          <Button variant="outline" size="sm" onClick={() => setPreview(!preview)}>
            {preview ? <PencilLine aria-hidden /> : <Eye aria-hidden />}
            {t(preview ? "edit" : "preview")}
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Toggle label={t("steps")} checked={form.steps} onChange={(event) => change({ ...form, steps: event.target.checked })} />
          {otherJobs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-[230px]">
                <SelectInput aria-label={t("copyFrom")} value={from} onChange={(event) => setFrom(event.target.value)}>
                  <option value="">{t("copyFrom")}</option>
                  {otherJobs.map(({ id, title }) => (
                    <option key={id} value={id}>
                      {say(title, locale)}
                    </option>
                  ))}
                </SelectInput>
              </div>
              {from && (
                <Confirm
                  trigger={
                    <Button variant="outline" size="sm">
                      {t("copy")}
                    </Button>
                  }
                  title={t("copyAsk")}
                  body={t("copyBody")}
                  action={t("copy")}
                  danger={false}
                  pending={copying}
                  onConfirm={copy}
                />
              )}
            </div>
          )}
        </div>
        {asked.length > 0 && <Note>{t("liveNote")}</Note>}
      </SectionCard>

      {preview ? (
        <FormPreview form={form} />
      ) : (
        <>
          {form.sections.map((section, index) => (
            <Card key={section.id} className="flex flex-col gap-4 p-(--s-pad-card) max-[600px]:p-3">
              {form.sections.length > 1 && (
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <WordsField label={t("section", { number: index + 1 })} value={section.title} onChange={(title) => change(updateSection(form, section.id, { title }))} maxLength={120} />
                  </div>
                  <div className="flex pt-7">
                    <IconButton aria-label={t("up")} disabled={index === 0} onClick={() => change(moveSection(form, section.id, -1))}>
                      <ArrowUp aria-hidden />
                    </IconButton>
                    <IconButton aria-label={t("down")} disabled={index === form.sections.length - 1} onClick={() => change(moveSection(form, section.id, 1))}>
                      <ArrowDown aria-hidden />
                    </IconButton>
                    <Confirm
                      trigger={
                        <IconButton aria-label={t("removeSection")}>
                          <Trash2 aria-hidden />
                        </IconButton>
                      }
                      title={t("removeSectionAsk")}
                      body={t("removeSectionBody", { count: section.questions.length })}
                      action={t("removeSection")}
                      pending={false}
                      onConfirm={(close) => {
                        change(removeSection(form, section.id));
                        close();
                      }}
                    />
                  </div>
                </div>
              )}
              {section.questions.length === 0 && <p className="text-[13px] text-(--s-subtle)">{t("empty")}</p>}
              <SortableList
                id={`questions-${section.id}`}
                items={section.questions}
                getId={(question) => question.id}
                handleLabel={(question) => t("drag", { name: say(question.label, locale) || t(`types.${question.type}`) })}
                disabled={!editable}
                onReorder={(next) => change(updateSection(form, section.id, { questions: next }))}
                renderItem={(question, _, { handle, isDragging }) => (
                  <QuestionRow
                    question={question}
                    handle={handle}
                    dragging={isDragging}
                    open={open === question.id}
                    onOpen={() => setOpen(open === question.id ? null : question.id)}
                    problem={problems.find(({ questionId }) => questionId === question.id)?.problem}
                    onCopy={() => change(duplicateQuestion(form, question.id, newId))}
                    onRemove={() => change(removeQuestion(form, question.id))}
                  >
                    <QuestionEditor
                      question={question}
                      earlier={questions.slice(0, questions.indexOf(question))}
                      locked={asked.some(({ id }) => id === question.id)}
                      sections={form.sections}
                      sectionId={section.id}
                      onSection={(id) => change(moveToSection(form, question.id, id))}
                      onChange={(over) => change(updateQuestion(form, question.id, over))}
                    />
                  </QuestionRow>
                )}
              />
              <AddQuestion section={section} used={questions} onAdd={(question) => add(section.id, question)} />
            </Card>
          ))}
          <div>
            <Button variant="outline" disabled={form.sections.length >= 15} onClick={() => change({ ...form, sections: [...form.sections, { id: newId(), title: { ar: "", en: "" }, questions: [] }] })}>
              <Plus aria-hidden />
              {t("addSection")}
            </Button>
          </div>
        </>
      )}
    </>
  );
}

function QuestionRow({ question, handle, dragging, open, onOpen, problem, onCopy, onRemove, children }: { question: Question; handle: React.ReactNode; dragging: boolean; open: boolean; onOpen: () => void; problem?: FormProblem; onCopy: () => void; onRemove: () => void; children: React.ReactNode }) {
  const t = useTranslations("team.form");
  const locale = useLocale();
  const label = say(question.label, locale) || say(question.description, locale) || t("unnamed");
  return (
    <div className={cn("rounded-(--s-r-field) border border-(--s-field) bg-(--s-surface)", dragging && "shadow-(--s-shadow-menu)", problem && "border-destructive/50")}>
      <div className="flex items-center gap-1 p-1.5">
        {handle}
        <button type="button" aria-expanded={open} onClick={onOpen} className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-1.5 text-start hover:bg-(--s-tint)">
          <span className="min-w-0 flex-1">
            <bdi className="block truncate text-sm font-semibold text-(--s-ink)">{label}</bdi>
            <span className="block text-xs text-(--s-subtle)">{[t(`types.${question.type}`), question.required && t("required"), question.showIf && t("conditional")].filter(Boolean).join(" · ")}</span>
          </span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-(--s-subtle) transition-transform", open && "rotate-180")} />
        </button>
        <IconButton aria-label={t("duplicate", { name: label })} onClick={onCopy}>
          <Copy aria-hidden />
        </IconButton>
        <IconButton aria-label={t("remove", { name: label })} onClick={onRemove}>
          <Trash2 aria-hidden />
        </IconButton>
      </div>
      {problem && <p className="px-3 pb-2 text-xs font-semibold text-destructive">{t(`problems.${problem}`)}</p>}
      {open && <div className="border-t border-(--s-line-soft) p-4 max-[600px]:p-3">{children}</div>}
    </div>
  );
}

const ITEM = "min-h-9 rounded-lg text-[13px]";

function AddQuestion({ used, onAdd }: { section: FormSection; used: readonly Question[]; onAdd: (question: Question) => void }) {
  const t = useTranslations("team.form");
  const locale = useLocale();
  const standards = STANDARD_FIELDS.filter((field) => !used.some(({ standard }) => standard === field));
  const menus = [
    { key: "new", items: QUESTION_TYPES.map((type) => ({ key: type, label: t(`types.${type}`), make: () => newQuestion(type, newId) })) },
    { key: "standard", items: standards.map((field) => ({ key: field, label: say(standardLabel(field), locale), make: () => standardQuestion(field, newId) })) },
    { key: "ready", items: READY_KEYS.map((key) => ({ key, label: say(readyLabel(key), locale), make: () => readyQuestion(key, newId) })) },
  ] as const;
  return (
    <div className="flex flex-wrap gap-2">
      {menus.map(({ key, items }) =>
        items.length > 0 ? (
          <DropdownMenu key={key}>
            <DropdownMenuTrigger asChild>
              <Button variant={key === "new" ? "solid" : "outline"} size="sm">
                <Plus aria-hidden />
                {t(`add.${key}`)}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-[320px] w-64 overflow-y-auto rounded-(--s-r-menu) border-(--s-line) bg-(--s-surface) p-1.5">
              <DropdownMenuLabel className="text-xs text-(--s-subtle)">{t(`addHint.${key}`)}</DropdownMenuLabel>
              {items.map((item) => (
                <DropdownMenuItem key={item.key} className={ITEM} onSelect={() => onAdd(item.make())}>
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null,
      )}
    </div>
  );
}
