"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, RotateCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { checkAnswers, say, type AnswerProblem, type FormDefinition, type RawAnswer, type RawAnswers } from "@workspace/lib/careers";
import type { ApplicantField } from "@workspace/lib/careers/server";
import { apply, type ApplyAnswer } from "@/actions/apply";
import { QuestionField, type Upload } from "@/components/form/question-field.client";
import { Button, Card, Field, FieldRow, invalidProps, Note, TextInput } from "@/components/ui";
import { PhoneField } from "@/components/ui/phone-field.client";
import { Link, useRouter } from "@/i18n/navigation";
import { readEmail } from "@/lib/auth/auth.lib";
import { formPages } from "@/lib/site/steps.lib";
import { useServerAction } from "@/lib/use-server-action.client";

type Person = { name: string; email: string; phone: string };
type Draft = { person: Person; raw: RawAnswers };
type Failure = Exclude<Extract<ApplyAnswer, { ok: false }>["error"], "fields">;

const NOBODY: Person = { name: "", email: "", phone: "" };

const upload =
  (slug: string): Upload =>
  async (question, file) => {
    const response = await fetch(`/api/files?${new URLSearchParams({ job: slug, question: question.id })}`, { method: "POST", body: file, headers: { "Content-Type": "application/octet-stream", "x-file-name": encodeURIComponent(file.name.slice(0, 200)) } });
    return response.json();
  };

export function ApplyForm({ slug, versionId, form, source, country }: { slug: string; versionId: string; form: FormDefinition; source: string; country: string }) {
  const t = useTranslations("apply");
  const locale = useLocale();
  const router = useRouter();
  const box = useRef<HTMLFormElement>(null);
  const [person, setPerson] = useState(NOBODY);
  const [raw, setRaw] = useState<RawAnswers>({});
  const [agreed, setAgreed] = useState(false);
  const [page, setPage] = useState(0);
  const [wrong, setWrong] = useState<ApplicantField[]>([]);
  const [problems, setProblems] = useState<Record<string, AnswerProblem>>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [uploading, setUploading] = useState(0);
  const [restored, setRestored] = useState(false);
  const [sent, setSent] = useState(false);

  // What was typed waits in this tab, for a reload or a wrong tap. It is gone with the tab: many people share a computer.
  const key = `careers-draft:${slug}:${versionId}`;
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "null") as Draft | null;
      // After the first paint, which must match the server's.
      if (saved) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPerson({ ...NOBODY, ...saved.person });
        setRaw(saved.raw ?? {});
      }
    } catch {
      // Private browsing, or something else wrote there: start empty.
    }
    setRestored(true);
  }, [key]);
  useEffect(() => {
    if (!restored || sent) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({ person, raw } satisfies Draft));
    } catch {
      // The form works without it.
    }
  }, [key, person, raw, restored, sent]);

  const pages = formPages(form, raw);
  const at = Math.min(page, pages.length - 1);
  const last = at === pages.length - 1;
  const pageOf = (questionId: string) => pages.findIndex((sections) => sections.some(({ questions }) => questions.some(({ id }) => id === questionId)));

  /** Goes to the first thing that is wrong, once it is on the page. */
  const showFirst = () =>
    requestAnimationFrame(() => {
      const first = box.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-wrong=true]");
      const target = first?.matches("input, select, textarea") ? first : first?.querySelector<HTMLElement>("input, select, textarea");
      (target ?? first)?.focus();
      first?.scrollIntoView({ block: "center" });
    });
  const mark = (fields: ApplicantField[], answers: Record<string, AnswerProblem>) => {
    setWrong(fields);
    setProblems(answers);
    const where = [...(fields.some((field) => field !== "agreed") ? [0] : []), ...Object.keys(answers).map(pageOf), ...(fields.includes("agreed") ? [pages.length - 1] : [])].filter((index) => index >= 0);
    if (where.length > 0) setPage(Math.min(...where));
    showFirst();
  };

  const { pending, run } = useServerAction<[Parameters<typeof apply>[0]], ApplyAnswer>(apply, { ok: false, error: "generic" }, (answer) => {
    if (answer.ok) {
      setSent(true);
      try {
        sessionStorage.removeItem(key);
      } catch {
        // Nothing was saved then.
      }
      return router.replace(`/jobs/${slug}/applied`);
    }
    if (answer.error === "fields") return mark(answer.fields, answer.answers);
    setFailure(answer.error);
    // The files are gone from the server, so they are chosen again.
    if (answer.error === "files_gone") setRaw((now) => Object.fromEntries(Object.entries(now).filter(([, value]) => !value?.file)));
  });

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || sent || uploading > 0) return;
    setFailure(null);
    // The same rules as the server's, for the pages up to this one.
    const upTo = new Set(pages.slice(0, at + 1).flatMap((sections) => sections.flatMap(({ questions }) => questions.map(({ id }) => id))));
    const answers = Object.fromEntries(Object.entries(checkAnswers(form, raw).problems).filter(([id]) => upTo.has(id)));
    const fields: ApplicantField[] = [...(person.name.trim().length < 2 ? ["name" as const] : []), ...(readEmail(person.email) ? [] : ["email" as const]), ...(person.phone ? [] : ["phone" as const]), ...(last && !agreed ? ["agreed" as const] : [])];
    if (fields.length > 0 || Object.keys(answers).length > 0) return mark(fields, answers);
    setWrong([]);
    setProblems({});
    if (!last) {
      setPage(at + 1);
      return requestAnimationFrame(() => {
        window.scrollTo({ top: 0 });
        box.current?.querySelector<HTMLElement>("input:not([type=file]), select, textarea")?.focus({ preventScroll: true });
      });
    }
    const extra = String(new FormData(event.currentTarget).get("company_fax") ?? "");
    run({ slug, versionId, ...person, phoneCountry: country, answers: raw, agreed: true, source, extra });
  };

  const type = (name: keyof Person) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setPerson((now) => ({ ...now, [name]: event.target.value }));
    setWrong((now) => now.filter((field) => field !== name));
  };
  const answer = (id: string) => (value: RawAnswer | undefined) => {
    setRaw(({ [id]: _, ...others }) => (value ? { ...others, [id]: value } : others));
    setProblems(({ [id]: _, ...others }) => others);
  };
  const required = (label: "name" | "email" | "phone") => (
    <>
      {t(label)}
      <span aria-hidden className="text-destructive">
        {" *"}
      </span>
    </>
  );
  const missing = wrong.length + Object.keys(problems).length;

  return (
    // method="post": sent before the page is ready, it must not put what was typed in the address.
    <form ref={box} method="post" noValidate onSubmit={submit} aria-busy={pending} className="flex flex-col gap-5">
      {pages.length > 1 && (
        <div>
          <p className="text-[13px] font-semibold text-(--s-muted)">{t("step", { step: at + 1, steps: pages.length })}</p>
          <div role="progressbar" aria-label={t("progress")} aria-valuemin={1} aria-valuemax={pages.length} aria-valuenow={at + 1} className="mt-2 h-1.5 overflow-hidden rounded-full bg-(--s-field)">
            <div className="h-full rounded-full bg-(--s-primary) transition-[width] duration-200" style={{ width: `${((at + 1) / pages.length) * 100}%` }} />
          </div>
        </div>
      )}
      {at === 0 && (
        <Card className="flex flex-col gap-4 p-5 max-[600px]:p-4">
          <h2 className="text-[16px] font-bold text-(--s-ink)">{t("you")}</h2>
          <Field label={required("name")} htmlFor="apply-name" error={wrong.includes("name") && t("nameError")}>
            <TextInput id="apply-name" name="name" autoComplete="name" dir="auto" maxLength={120} value={person.name} onChange={type("name")} aria-required {...invalidProps("apply-name", wrong.includes("name"))} />
          </Field>
          <FieldRow>
            <Field label={required("email")} htmlFor="apply-email" note={t("emailNote")} error={wrong.includes("email") && t("emailError")}>
              <TextInput id="apply-email" name="email" type="email" autoComplete="email" dir="ltr" maxLength={254} value={person.email} onChange={type("email")} aria-required {...invalidProps("apply-email", wrong.includes("email"))} className="rtl:text-right" />
            </Field>
            <Field label={required("phone")} htmlFor="apply-phone" error={wrong.includes("phone") && t("phoneError")}>
              <PhoneField
                key={String(restored)}
                id="apply-phone"
                name="phone"
                defaultCountry={country as "EG"}
                defaultValue={person.phone}
                onValueChange={(phone) => {
                  setPerson((now) => (now.phone === phone ? now : { ...now, phone }));
                  if (phone) setWrong((now) => (now.includes("phone") ? now.filter((field) => field !== "phone") : now));
                }}
                {...invalidProps("apply-phone", wrong.includes("phone"))}
              />
            </Field>
          </FieldRow>
        </Card>
      )}
      {pages[at]!.map((section) => (
        <Card key={section.id} className="flex flex-col gap-5 p-5 max-[600px]:p-4">
          {say(section.title, locale) && (
            <h2 dir="auto" className="text-[16px] font-bold text-(--s-ink)">
              {say(section.title, locale)}
            </h2>
          )}
          {section.questions.map((question) => (
            <QuestionField key={question.id} question={question} raw={raw[question.id]} problem={problems[question.id]} onChange={answer(question.id)} upload={upload(slug)} onUploading={(busy) => setUploading((now) => now + (busy ? 1 : -1))} />
          ))}
        </Card>
      ))}
      {/* Nobody sees or reaches this field. A bot that fills everything does. */}
      <div aria-hidden className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <label>
          Fax
          <input name="company_fax" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {last && (
        <label data-wrong={wrong.includes("agreed")} className="flex cursor-pointer items-start gap-3 text-sm leading-[1.8] text-(--s-text)">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => {
              setAgreed(event.target.checked);
              setWrong((now) => now.filter((field) => field !== "agreed"));
            }}
            aria-required
            {...invalidProps("apply-agreed", wrong.includes("agreed"))}
            className="mt-1 size-[18px] shrink-0 accent-(--s-primary)"
          />
          <span>
            {t.rich("agree", {
              privacy: (chunks) => (
                <Link href="/privacy" target="_blank" className="font-semibold text-(--s-link) underline">
                  {chunks}
                </Link>
              ),
            })}
            {wrong.includes("agreed") && (
              <span id="apply-agreed-error" className="block text-xs font-semibold text-destructive">
                {t("agreeError")}
              </span>
            )}
          </span>
        </label>
      )}
      <div role="alert" className="empty:hidden">
        {failure ? (
          <Note tone="danger" icon={AlertCircle}>
            {t(`failed.${failure}`)}
            {failure === "form_changed" && (
              <Button variant="mini" size="sm" className="mt-2" onClick={() => window.location.reload()}>
                <RotateCw aria-hidden />
                {t("reload")}
              </Button>
            )}
          </Note>
        ) : (
          missing > 0 && (
            <Note tone="danger" icon={AlertCircle}>
              {t("check", { count: missing })}
            </Note>
          )
        )}
      </div>
      <div className="flex gap-3">
        {at > 0 && (
          <Button variant="outline" className="h-[52px] px-6" disabled={pending} onClick={() => setPage(at - 1)}>
            {t("previous")}
          </Button>
        )}
        <Button type="submit" size="wide" className="flex-1" disabled={pending || sent || uploading > 0}>
          {uploading > 0 ? t("uploading") : pending || sent ? t("sending") : last ? t("send") : t("next")}
        </Button>
      </div>
    </form>
  );
}
