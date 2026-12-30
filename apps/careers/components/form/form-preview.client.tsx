"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { checkAnswers, say, type AnswerProblem, type FormDefinition, type RawAnswers } from "@workspace/lib/careers";
import { Button, Card, Note } from "@/components/ui";
import { shownSections } from "@/lib/site/steps.lib";
import { QuestionField, type Upload } from "./question-field.client";

/** No file leaves the browser. */
const upload: Upload = async (_, file) => ({ id: crypto.randomUUID(), secret: "", name: file.name });

/** The questions as an applicant gets them, conditions and errors included. Nothing is sent. */
export function FormPreview({ form }: { form: FormDefinition }) {
  const t = useTranslations("team.form");
  const locale = useLocale();
  const [raw, setRaw] = useState<RawAnswers>({});
  const [problems, setProblems] = useState<Record<string, AnswerProblem> | null>(null);
  const sections = shownSections(form, raw);
  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-4">
      <Note icon={Eye}>{t("previewNote")}</Note>
      {sections.map((section, index) => (
        <Card key={section.id} className="flex flex-col gap-5 p-5 max-[600px]:p-4">
          {(form.steps || say(section.title, locale)) && (
            <h3 className="text-[16px] font-bold text-(--s-ink)">
              {form.steps && <span className="text-(--s-subtle)">{index + 1}. </span>}
              <bdi>{say(section.title, locale)}</bdi>
            </h3>
          )}
          {section.questions.map((question) => (
            <QuestionField
              key={question.id}
              question={question}
              raw={raw[question.id]}
              problem={problems?.[question.id]}
              onChange={(value) => {
                setRaw(({ [question.id]: _, ...others }) => (value ? { ...others, [question.id]: value } : others));
                setProblems(null);
              }}
              upload={upload}
              onUploading={() => {}}
            />
          ))}
        </Card>
      ))}
      <div className="flex items-center gap-3">
        <Button variant="outline" onClick={() => setProblems(checkAnswers(form, raw).problems)}>
          {t("check")}
        </Button>
        {problems && <span role="status">{t("checked", { count: Object.keys(problems).length })}</span>}
      </div>
    </div>
  );
}
